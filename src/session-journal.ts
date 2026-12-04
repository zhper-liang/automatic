import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { atomicWriteFile, withFileLock } from './filememo.ts';
import { projectKeyForCwd } from './store.ts';

export interface JournalSource {
  sessionId: string;
  title: string;
  cwd?: string;
}

export interface SessionTurn {
  role: string;
  text: string;
  sourceId?: string;
}

interface JournalEntry extends SessionTurn {
  event_id: number;
  turn_complete: true;
  timestamp: string;
  source?: JournalSource;
}

function entries(path: string): JournalEntry[] {
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8').trimEnd().split('\n').filter(Boolean).map(line => JSON.parse(line));
}

function checkedName(name: string): string {
  if (!name || name === '.' || name === '..' || /[/\\\0]/.test(name)) throw new Error('Invalid session journal name');
  return name;
}

export function appendSessionTurnsDelta(runtimeDir: string, source: JournalSource, turns: SessionTurn[], timestamp: string) {
  const root = source.cwd ? join(runtimeDir, 'workspaces', projectKeyForCwd(source.cwd)) : join(runtimeDir, 'orchestrator');
  const path = join(root, 'sessions', checkedName(source.sessionId) + '.jsonl');
  if (!turns.length) return;
  withFileLock(path + '.lock', () => {
    const previous = entries(path);
    const seen = new Set(previous.map(turn => turn.sourceId));
    const occurrences = new Map<string, number>();
    const delta: JournalEntry[] = [];
    let eventId = previous.at(-1)?.event_id ?? 0;
    for (const turn of turns) {
      const digest = turn.sourceId ?? createHash('sha256').update(JSON.stringify([turn.role, turn.text])).digest('hex');
      const n = (occurrences.get(digest) ?? 0) + 1;
      occurrences.set(digest, n);
      const sourceId = digest + ':' + n;
      if (!seen.has(sourceId)) delta.push({ ...turn, sourceId, event_id: ++eventId, turn_complete: true, timestamp, source });
    }
    if (delta.length) appendFileSync(path, delta.map(record => JSON.stringify(record) + '\n').join(''));
  });
}

// A split transcript may finish out of order. Keep its upper bound frozen and record each
// completed chunk until all are acknowledged, then compact the receipt to one event ID.
interface PartialCursor {
  through: number;
  until: number;
  completed: number[];
}
type Cursors = Record<string, number | PartialCursor>;

function readCursors(path: string): Cursors {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
}

export function pendingJournals(runtimeDir: string, onlySession?: string) {
  const orchestrator = join(runtimeDir, 'orchestrator');
  const cursors = readCursors(join(orchestrator, 'distill_cursors.json'));
  const workspaces = join(runtimeDir, 'workspaces');
  const roots = [orchestrator, ...readdirSync(workspaces, { withFileTypes: true }).filter(dir => dir.isDirectory()).map(dir => join(workspaces, dir.name))];
  const pending = [];
  for (const root of roots) {
    const sessions = join(root, 'sessions');
    if (!existsSync(sessions)) continue;
    for (const file of readdirSync(sessions, { withFileTypes: true })) {
      if (!file.isFile() || !file.name.endsWith('.jsonl')) continue;
      const id = file.name.slice(0, -6);
      if (onlySession && id !== onlySession) continue;
      const cursor = cursors[id] ?? 0;
      const through = typeof cursor === 'number' ? cursor : cursor.through;
      const until = typeof cursor === 'number' ? Infinity : cursor.until;
      const completed = typeof cursor === 'number' ? [] : cursor.completed;
      const turns = entries(join(sessions, file.name)).filter(turn => turn.event_id > through && turn.event_id <= until);
      if (!turns.length) continue;
      const source = turns.at(-1)!.source ?? { sessionId: id, title: id };
      pending.push({ ...source, turns, completed, lastEventId: turns.at(-1)!.event_id });
    }
  }
  return pending;
}

export function commitDistillCursor(runtimeDir: string, id: string, eventId: number, chunk?: { index: number; count: number }): void {
  const path = join(runtimeDir, 'orchestrator/distill_cursors.json');
  withFileLock(path + '.lock', () => {
    const cursors = readCursors(path);
    const previous = cursors[id] ?? 0;
    const through = typeof previous === 'number' ? previous : previous.through;
    if (through >= eventId) return;
    if (chunk) {
      const completed = new Set(typeof previous === 'number' ? [] : previous.completed);
      completed.add(chunk.index);
      cursors[id] = completed.size === chunk.count ? eventId : { through, until: eventId, completed: [...completed] };
    } else {
      cursors[id] = eventId;
    }
    atomicWriteFile(path, JSON.stringify(cursors, null, 2) + '\n');
  });
}
