import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { InboxEvent, InboxEventKind } from './types.ts';

const MAX_RETAINED_DONE = 50;

function atomicWrite(filePath: string, content: string): void {
  mkdirSync(dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmpPath, content, 'utf8');
  renameSync(tmpPath, filePath);
}

interface InboxFileData {
  events: InboxEvent[];
  scheduleRuns: Record<string, string>;
}

/**
 * Durable Event Inbox primitive (inspired by Anthropic's "Building Always-On Agents").
 * Buffers worker reports, timer follow-ups, schedules, and external triggers in a plain JSON file,
 * deduplicates pending entries by `dedupeKey`, and drains them sequentially into Master.
 */
export class EventInbox {
  readonly filePath: string;
  private readonly now: () => Date;
  private draining = false;
  private readonly inFlight = new Set<string>();

  constructor(stateDir: string, now: () => Date = () => new Date()) {
    this.filePath = join(stateDir, 'inbox.json');
    this.now = now;
    if (!existsSync(this.filePath)) {
      this.write({ events: [], scheduleRuns: {} });
    }
  }

  enqueue(input: {
    dedupeKey: string;
    kind: InboxEventKind;
    title: string;
    body: string;
    taskId?: string;
    sessionId?: string;
  }): { event: InboxEvent; deduplicated: boolean } {
    const data = this.read();
    const existing = data.events.find(
      (item) => item.status === 'pending' && item.dedupeKey === input.dedupeKey,
    );
    if (existing) {
      return { event: existing, deduplicated: true };
    }

    const event: InboxEvent = {
      id: randomUUID().slice(0, 8),
      dedupeKey: input.dedupeKey,
      kind: input.kind,
      title: input.title,
      body: input.body,
      ...(input.taskId ? { taskId: input.taskId } : {}),
      ...(input.sessionId ? { sessionId: input.sessionId } : {}),
      status: 'pending',
      createdAt: this.now().toISOString(),
    };

    data.events.push(event);
    this.write(data);
    return { event, deduplicated: false };
  }

  pending(): InboxEvent[] {
    return this.read().events.filter((item) => item.status === 'pending');
  }

  lastScheduleRunDate(scheduleId: string): string | undefined {
    return this.read().scheduleRuns[scheduleId];
  }

  markScheduleRunDate(scheduleId: string, localDateKey: string): void {
    const data = this.read();
    data.scheduleRuns[scheduleId] = localDateKey;
    this.write(data);
  }

  // Leases are process-local. An interrupted delivery stays pending on disk for the next startup.
  claimPending(): InboxEvent[] {
    const batch = this.pending().filter((item) => !this.inFlight.has(item.id));
    for (const item of batch) this.inFlight.add(item.id);
    return batch;
  }

  release(batch: InboxEvent[]): void {
    for (const item of batch) this.inFlight.delete(item.id);
  }

  acknowledge(batch: InboxEvent[]): void {
    const doneIds = new Set(batch.map((item) => item.id));
    const nowIso = this.now().toISOString();
    const data = this.read();
    for (const item of data.events) {
      if (doneIds.has(item.id)) {
        item.status = 'done';
        item.processedAt = nowIso;
      }
    }
    const pending = data.events.filter((item) => item.status === 'pending');
    const done = data.events.filter((item) => item.status === 'done').slice(-MAX_RETAINED_DONE);
    this.write({ events: [...done, ...pending], scheduleRuns: data.scheduleRuns });
  }

  async drain(deliver: (batch: InboxEvent[]) => Promise<void>): Promise<InboxEvent[]> {
    if (this.draining) return [];
    const batch = this.claimPending();
    if (!batch.length) return [];

    this.draining = true;
    try {
      await deliver(batch);
      this.acknowledge(batch);
      return batch;
    } finally {
      this.release(batch);
      this.draining = false;
    }
  }

  private read(): InboxFileData {
    const raw = readFileSync(this.filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<InboxFileData>;
    return {
      events: Array.isArray(parsed.events) ? parsed.events : [],
      scheduleRuns: parsed.scheduleRuns && typeof parsed.scheduleRuns === 'object' ? parsed.scheduleRuns : {},
    };
  }

  private write(data: InboxFileData): void {
    atomicWrite(this.filePath, JSON.stringify(data, null, 2) + '\n');
  }
}
