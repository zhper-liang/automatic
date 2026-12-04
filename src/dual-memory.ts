import { appendSessionTurnsDelta, type JournalSource, type SessionTurn } from './session-journal.ts';
import { migrateLegacyV03Memory } from './legacy-memory.ts';
import { execFile, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, lstatSync, mkdirSync, renameSync, readFileSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { atomicWriteFile, FileMemoCache, withFileLock } from './filememo.ts';

const execFileAsync = promisify(execFile);
function isGitMissing(error: unknown): boolean {
  const failure = error as NodeJS.ErrnoException;
  return failure?.code === 'ENOENT' && failure.path === 'git';
}

const GIT_READ_FLAGS = ['--no-optional-locks', '-c', 'core.fsmonitor=false'] as const;
const GIT_WRITE_FLAGS = ['-c', 'core.fsmonitor=false', '-c', 'commit.gpgsign=false'] as const;
const GIT_TIMEOUT_MS = 5_000;

function parseGitLogOutput(out: string): MemoryGitCommit[] {
  const trimmed = out.trim();
  if (!trimmed) return [];
  return trimmed.split(/\r?\n/).map((line) => {
    const [hash = '', date = '', ...rest] = line.split('\t');
    return { hash, date, message: rest.join('\t') };
  });
}

function parseGitStatusOutput(rawStatus: string): LongTermDirtyFile[] {
  const dirtyFiles: LongTermDirtyFile[] = [];
  for (const rawLine of rawStatus.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const code = rawLine.slice(0, 2);
    let filePath = rawLine.slice(3).trim();
    if (filePath.includes(' -> ')) {
      filePath = filePath.split(' -> ').pop()!.trim();
    }
    if (filePath.startsWith('"') && filePath.endsWith('"')) {
      filePath = filePath.slice(1, -1);
    }
    if (!filePath || filePath.endsWith('.tmp') || filePath.endsWith('.lock')) continue;

    const status: LongTermDirtyFile['status'] =
      code === '??'
        ? 'untracked'
        : code.includes('D')
          ? 'deleted'
          : code.includes('A')
            ? 'added'
            : 'modified';
    dirtyFiles.push({
      status,
      relPath: `long_term/${toPosixPath(filePath)}`,
    });
  }
  return dirtyFiles;
}

function buildAuditResult(dirtyFiles: LongTermDirtyFile[], diffPreview: string, nowIso: string): LongTermAuditResult {
  if (!dirtyFiles.length) {
    return { clean: true, dirtyFiles: [], checkedAt: nowIso };
  }
  const untrackedNotes = dirtyFiles
    .filter((f) => f.status === 'untracked')
    .map((f) => `[untracked] ${f.relPath}`);
  const combinedDiff = [diffPreview.trim(), ...untrackedNotes].filter(Boolean).join('\n').slice(0, 6_000);
  return {
    clean: false,
    dirtyFiles,
    ...(combinedDiff ? { diffPreview: combinedDiff } : {}),
    checkedAt: nowIso,
  };
}
import type {
  BoardMetadata,
  LongTermAuditResult,
  LongTermDirtyFile,
  MemoryFileEntry,
  MemoryFindHit,
  MemoryFindResult,
  MemoryGitCommit,
  MemoryProposalAction,
  MemoryProposalCard,
  RuntimeWriteMode,
  TaskView,
} from './types.ts';

const DEFAULT_PERSONA_MD = `# 总管人设与调度原则 (Persona)

- 角色：用户的常驻自动挡个人总管助理，统筹多工作区与多子会话。
- 原则：简单问题直接回答；持续性/独立上下文事务拆分子会话执行；跨工作区冲突由总管桥接。
`;

const DEFAULT_USER_PROFILE_MD = `# 长期个人画像与偏好 (User Profile)

- 语言风格：中文，简洁直接、少废话，优先给出可执行的草稿与下一步。
`;

const DEFAULT_PROACTIVE_POLICY_MD = `# 主动提醒与免打扰策略 (Proactive Policy)

- Start Quiet：巡检唤醒若无须打扰用户，直接输出 \`NO_ACTION\`。
- 仅在真正需要用户拍板、推进阻塞或临近截止时提醒。
`;

const DEFAULT_DISPATCH_STATE_MD = `# 总管跨区调度状态 (Dispatch State)

- 当前无跨工作区待协调事项。
`;

const DEFAULT_RULES_TEMPLATE_MD = `<!-- autopilot:template -->
# 项目工程铁律与长期规则 (Rules)

## 架构边界与约束
- （待 AI 协作沉淀或手动补充）

## 常见踩坑与规避方案
- （待 AI 协作沉淀或手动补充）
`;

export const TEMPLATE_MARKER = '<!-- autopilot:template -->';

export function isTemplatePlaceholder(content?: string): boolean {
  if (!content || !content.trim()) return true;
  return content.includes(TEMPLATE_MARKER);
}

export function stripTemplateMarker(content: string): string {
  return content
    .replace(/^\s*<!--\s*autopilot:template\s*-->\s*\r?\n?/gm, '')
    .replace(/^-\s*（待 AI 协作沉淀或手动补充）\s*\r?\n?/gm, '');
}

function loadBundledTemplate(filename: string, fallback: string): string {
  try {
    return readFileSync(new URL(`../skills/autopilot-memory/templates/${filename}`, import.meta.url), 'utf8');
  } catch {
    return fallback;
  }
}

const DEFAULT_GITIGNORE = `# High-frequency runtime memory & sidecar inbox stay out of long_term Git history
runtime/
inbox/
`;

function toPosixPath(p: string): string {
  return p.split(sep).join('/');
}

interface ParsedMarkdownMeta {
  title: string;
  summary: string;
  headings: string[];
  tags: string[];
  lineCount: number;
  charCount: number;
}

function parseMarkdownMeta(content: string, fallbackName: string): ParsedMarkdownMeta {
  const { meta, body } = parseSimpleFrontmatter(content);
  const rawLines = body.split(/\r?\n/);
  const trimmedLines = rawLines.map((l) => l.trim());
  const h1 = trimmedLines.find((l) => /^#\s+/.test(l))?.replace(/^#\s+/, '').trim();
  const firstBody = trimmedLines.find((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith('---')) ?? '';
  const summary = firstBody.replace(/^[-*]\s+/, '').slice(0, 120);

  const headings: string[] = [];
  for (const line of trimmedLines) {
    const match = /^#{2,3}\s+(.+)$/.exec(line);
    if (match?.[1]) {
      headings.push(match[1].trim());
      if (headings.length >= 24) break;
    }
  }

  const tags: string[] = [];
  if (meta.tags) {
    const cleaned = meta.tags.replace(/^\[|\]$/g, '');
    for (const part of cleaned.split(/[,，\s]+/)) {
      const t = part.replace(/^["']|["']$/g, '').trim();
      if (t) tags.push(t);
    }
  }

  return {
    title: h1 || fallbackName,
    summary,
    headings,
    tags,
    charCount: content.length,
    lineCount: content ? content.split(/\r?\n/).length : 0,
  };
}

function findNearestHeading(content: string, matchOffset: number): string | undefined {
  if (matchOffset < 0) return undefined;
  const before = content.slice(0, matchOffset);
  const lines = before.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = /^#{1,3}\s+(.+)$/.exec(lines[i]!.trim());
    if (m?.[1]) return m[1].trim();
  }
  return undefined;
}

function parseSimpleFrontmatter(raw: string): { meta: Record<string, string>; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!match) return { meta: {}, body: raw };
  const meta: Record<string, string> = {};
  for (const line of match[1]!.split(/\r?\n/)) {
    const cleaned = line.trim();
    const idx = cleaned.indexOf(':');
    if (idx <= 0) continue;
    const key = cleaned.slice(0, idx).trim();
    const value = cleaned.slice(idx + 1).trim();
    const val = /^"(?:[^"\\]|\\["\\/bfnrt]|\\u[0-9a-f]{4})*"$/i.test(value)
      ? JSON.parse(value) as string
      : value.replace(/\s+#.*$/, '').replace(/^["']|["']$/g, '');
    if (key) meta[key] = val;
  }
  return { meta, body: match[2] ?? '' };
}

function parseProposalCard(raw: string, relPath: string, fallbackId: string, createdAt: string): MemoryProposalCard {
  const { meta, body } = parseSimpleFrontmatter(raw);
  const contentMatch = /###\s*提炼内容\s*\r?\n([\s\S]*?)(?=\r?\n###\s*原文依据|$)/.exec(body);
  const evidenceMatch = /###\s*原文依据\s*\r?\n([\s\S]*)$/.exec(body);
  const rawAction = meta.action;
  const action: MemoryProposalAction =
    rawAction === 'replace_section' || rawAction === 'new_file' ? rawAction : 'append';
  const rawStatus = meta.status;
  const status = rawStatus === 'approved' || rawStatus === 'rejected' ? rawStatus : 'pending';

  return {
    candidateId: meta.candidate_id || fallbackId,
    ...(meta.suggested_project ? { suggestedProject: decodeURIComponent(meta.suggested_project) } : {}),
    sourceSession: meta.source_session || 'autopilot',
    suggestedTarget: meta.suggested_target || 'long_term/global/user_profile.md',
    ...(meta.suggested_section ? { suggestedSection: meta.suggested_section } : {}),
    action,
    status,
    content: (contentMatch ? contentMatch[1] : body).trim(),
    ...(evidenceMatch?.[1]?.trim() ? { evidence: evidenceMatch[1].trim() } : {}),
    filePath: relPath,
    createdAt: meta.created_at || createdAt,
  };
}

function serializeProposalCard(card: MemoryProposalCard): string {
  const headerLines = [
    '---',
    `candidate_id: ${card.candidateId}`,
    `source_session: ${JSON.stringify(card.sourceSession)}`,
    ...(card.suggestedProject ? [`suggested_project: ${encodeURIComponent(card.suggestedProject)}`] : []),
    `suggested_target: ${JSON.stringify(card.suggestedTarget)}`,
    ...(card.suggestedSection ? [`suggested_section: ${JSON.stringify(card.suggestedSection)}`] : []),
    `action: ${card.action}`,
    `status: ${card.status}`,
    `created_at: ${card.createdAt}`,
    '---',
  ];
  const sections = ['', '### 提炼内容', card.content.trim()];
  if (card.evidence?.trim()) {
    sections.push('', '### 原文依据', card.evidence.trim());
  }
  return `${headerLines.join('\n')}${sections.join('\n')}\n`;
}

export function validateBoardFrontmatter(content: string): { valid: boolean; error?: string } {
  const { meta } = parseSimpleFrontmatter(content);
  if (!meta.workspace_id) return { valid: false, error: 'board.md missing required YAML field: workspace_id' };
  if (!meta.status) return { valid: false, error: 'board.md missing required YAML field: status' };
  if (!meta.priority) return { valid: false, error: 'board.md missing required YAML field: priority' };
  if (!meta.waiting_on) return { valid: false, error: 'board.md missing required YAML field: waiting_on' };
  return { valid: true };
}

/**
 * Single Source of Truth projection: derives mechanical `board.md` YAML metadata strictly from
 * live `tasks.json` + runtime running state so Agent only maintains narrative sections.
 */
export function projectBoardMetadata(wsKey: string, openTasksInWorkspace: readonly TaskView[]): BoardMetadata {
  let running = 0;
  let needsYou = 0;
  let triage = 0;
  let later = 0;
  let maxPriority = 0;
  let earliestMs = Number.POSITIVE_INFINITY;
  let earliestIso: string | undefined;
  const activeSessions: string[] = [];

  for (const task of openTasksInWorkspace) {
    if (task.column === 'done') continue;
    activeSessions.push(task.sessionId);
    if (task.running || task.column === 'running') running += 1;
    else if (task.column === 'needs_you') needsYou += 1;
    else if (task.column === 'triage') triage += 1;
    else later += 1;

    if (typeof task.priority === 'number' && task.priority > maxPriority) {
      maxPriority = task.priority;
    }

    for (const candidateIso of [task.nextNudgeAt, task.snoozedUntil, task.deadline]) {
      if (!candidateIso) continue;
      const ms = Date.parse(candidateIso);
      if (Number.isFinite(ms) && ms < earliestMs) {
        earliestMs = ms;
        earliestIso = candidateIso;
      }
    }
  }

  activeSessions.sort();

  const status =
    running > 0 ? 'running' : needsYou > 0 ? 'needs_you' : openTasksInWorkspace.length > 0 ? 'active' : 'idle';
  const priority = maxPriority >= 2 ? 'urgent' : maxPriority >= 1 ? 'high' : 'normal';
  const waitingOn: BoardMetadata['waitingOn'] =
    running > 0 ? 'sub_session' : needsYou > 0 || triage > 0 ? 'user' : 'none';

  return {
    workspaceId: wsKey,
    status,
    priority,
    waitingOn,
    ...(earliestIso ? { nextCheckAt: earliestIso } : {}),
    activeSessions,
    taskCounts: { running, needsYou, triage, later },
  };
}

function renderBoardDocument(meta: BoardMetadata, narrativeBody: string): string {
  const activeList = `[${(meta.activeSessions ?? []).join(', ')}]`;
  const counts = meta.taskCounts;
  const lines = [
    '---',
    `workspace_id: ${meta.workspaceId}`,
    `status: ${meta.status}`,
    `priority: ${meta.priority}`,
    `waiting_on: ${meta.waitingOn}`,
    ...(meta.nextCheckAt ? [`next_check_at: ${meta.nextCheckAt}`] : []),
    ...(meta.lastNotifiedAt ? [`last_notified_at: ${meta.lastNotifiedAt}`] : []),
    `active_sessions: ${activeList}`,
    ...(counts
      ? [`task_counts: "running=${counts.running}, needs_you=${counts.needsYou}, triage=${counts.triage}, later=${counts.later}"`]
      : []),
    '---',
    '',
    narrativeBody.trim(),
    '',
  ];
  return lines.join('\n');
}

function applySectionEdit(
  existing: string,
  content: string,
  action: MemoryProposalAction,
  section?: string,
): string {
  const trimmedContent = content.trim();
  if (action === 'new_file' || !existing.trim()) {
    const heading = section?.trim() ? `${section.trim()}\n\n` : '';
    return `${heading}${trimmedContent}\n`;
  }

  if (action === 'replace_section' && section?.trim()) {
    const escaped = section.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|\\r?\\n)(${escaped}\\r?\\n)([\\s\\S]*?)(?=\\r?\\n#{1,6}\\s+|$)`);
    if (regex.test(existing)) {
      return existing.replace(regex, (_m, lead, head) => `${lead}${head}\n${trimmedContent}\n`);
    }
    return `${existing.trimEnd()}\n\n${section.trim()}\n\n${trimmedContent}\n`;
  }

  // Default: append (under section if specified, else at end of file)
  const bullet = trimmedContent.startsWith('- ') || trimmedContent.startsWith('#') ? trimmedContent : `- ${trimmedContent}`;
  if (section?.trim()) {
    const escaped = section.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|\\r?\\n)(${escaped}\\r?\\n)([\\s\\S]*?)(?=\\r?\\n#{1,6}\\s+|$)`);
    if (regex.test(existing)) {
      return existing.replace(regex, (_m, lead, head, body) => `${lead}${head}${String(body).trimEnd()}\n${bullet}\n`);
    }
    return `${existing.trimEnd()}\n\n${section.trim()}\n\n${bullet}\n`;
  }

  return `${existing.trimEnd()}\n${bullet}\n`;
}

/**
 * Dual-Track File-First Memory Store (2026-12-03 finalized design):
 * - System B (`long_term/`): Human / approved writes only, Git version-controlled.
 * - System A (`runtime/`): Live agent working memory (`board.md`, `dispatch_state.md`, `sessions/*.jsonl`).
 * - Proposal Inbox (`inbox/pending/`, `inbox/archived/`): Structured sidecar YAML cards.
 */
export class DualMemoryStore {
  readonly stateDir: string;
  readonly longTermDir: string;
  readonly longTermGlobalDir: string;
  readonly longTermWorkspacesDir: string;
  readonly runtimeDir: string;
  readonly runtimeOrchestratorDir: string;
  readonly runtimeWorkspacesDir: string;
  readonly inboxDir: string;
  readonly pendingDir: string;
  readonly archivedDir: string;
  readonly cache: FileMemoCache;
  private auditCache?: { value: LongTermAuditResult; expiresAt: number };

  constructor(stateDir: string, cache = new FileMemoCache()) {
    this.stateDir = resolve(stateDir);
    this.longTermDir = join(this.stateDir, 'long_term');
    this.longTermGlobalDir = join(this.longTermDir, 'global');
    this.longTermWorkspacesDir = join(this.longTermDir, 'workspaces');
    this.runtimeDir = join(this.stateDir, 'runtime');
    this.runtimeOrchestratorDir = join(this.runtimeDir, 'orchestrator');
    this.runtimeWorkspacesDir = join(this.runtimeDir, 'workspaces');
    this.inboxDir = join(this.stateDir, 'inbox');
    this.pendingDir = join(this.inboxDir, 'pending');
    this.archivedDir = join(this.inboxDir, 'archived');
    this.cache = cache;

    for (const dir of [
      this.longTermGlobalDir,
      this.longTermWorkspacesDir,
      this.runtimeOrchestratorDir,
      this.runtimeWorkspacesDir,
      this.pendingDir,
      this.archivedDir,
    ]) {
      mkdirSync(dir, { recursive: true });
    }

    const gitignorePath = join(this.stateDir, '.gitignore');
    if (!existsSync(gitignorePath)) {
      atomicWriteFile(gitignorePath, DEFAULT_GITIGNORE);
    }

    const seeded: string[] = [];
    const seeds: Array<[string, string]> = [
      [join(this.longTermGlobalDir, 'persona.md'), DEFAULT_PERSONA_MD],
      [join(this.longTermGlobalDir, 'user_profile.md'), DEFAULT_USER_PROFILE_MD],
      [join(this.longTermGlobalDir, 'proactive_policy.md'), DEFAULT_PROACTIVE_POLICY_MD],
    ];
    for (const [file, content] of seeds) {
      if (!existsSync(file)) {
        atomicWriteFile(file, content, this.cache);
        seeded.push(toPosixPath(relative(this.longTermDir, file)));
      }
    }

    const dispatchState = join(this.runtimeOrchestratorDir, 'dispatch_state.md');
    if (!existsSync(dispatchState)) {
      atomicWriteFile(dispatchState, loadBundledTemplate('dispatch_state.md', DEFAULT_DISPATCH_STATE_MD), this.cache);
    }

    try {
      if (seeded.length) {
        this.commitLongTerm('memory(init): initialize long_term global templates', seeded);
      }
      this.migrateLegacyV03Memory();
    } catch (error) {
      if (!isGitMissing(error)) throw error;
      // The templates are usable. Retry any unfinished migration on the next startup.
    }
  }

  migrateLegacyV03Memory(): void {
    migrateLegacyV03Memory(this);
  }

  /* --------------------------- Safe Path Guard ---------------------------- */

  resolveAllowedMarkdownPath(relPath: string, allowedRoots: readonly ('long_term' | 'runtime')[] = ['long_term', 'runtime']): {
    relPath: string;
    absPath: string;
    track: 'long_term' | 'runtime';
  } {
    const clean = relPath.replace(/\\/g, '/').trim();
    if (!clean || /[\x00-\x1f]/.test(clean) || clean.split('/').some(part => !part || part.startsWith('.') || part.includes(':')) || !clean.endsWith('.md')) {
      throw new Error(`Invalid markdown memory path: ${relPath}`);
    }
    const track = clean.startsWith('long_term/')
      ? 'long_term'
      : clean.startsWith('runtime/')
        ? 'runtime'
        : null;
    if (!track || !allowedRoots.includes(track)) {
      throw new Error(`Path must reside under ${allowedRoots.join(' or ')}: ${relPath}`);
    }
    const absPath = resolve(this.stateDir, clean);
    const rootDir = track === 'long_term' ? this.longTermDir : this.runtimeDir;
    if (!absPath.startsWith(`${rootDir}${sep}`)) {
      throw new Error(`Path escapes memory root: ${relPath}`);
    }
    let ancestor = absPath;
    while (ancestor !== this.stateDir) {
      if (lstatSync(ancestor, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error(`Symlink in memory path: ${relPath}`);
      ancestor = dirname(ancestor);
    }
    return { relPath: clean, absPath, track };
  }

  /* ------------------------- Git Versioning (long_term) ------------------- */

  commitLongTerm(message: string, paths?: string[]): { committed: boolean; hash?: string; reason?: string } {
    const gitEnv = {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0',
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_LITERAL_PATHSPECS: '1',
    };
    const normalizedPaths = paths?.map((p) => toPosixPath(p).trim()).filter(Boolean);
    if (paths !== undefined && !normalizedPaths?.length) {
      return { committed: false, reason: 'nothing-to-commit' };
    }
    const pathspec = normalizedPaths ? ['--', ...normalizedPaths] : [];
    if (!existsSync(join(this.longTermDir, '.git'))) {
      execFileSync('git', [...GIT_WRITE_FLAGS, 'init', '-q'], {
        cwd: this.longTermDir,
        env: gitEnv,
        stdio: 'pipe',
        timeout: GIT_TIMEOUT_MS,
      });
    }
    execFileSync('git', [...GIT_WRITE_FLAGS, 'add', '-A', ...pathspec], {
      cwd: this.longTermDir,
      env: gitEnv,
      stdio: 'pipe',
      timeout: GIT_TIMEOUT_MS,
    });
    const status = execFileSync('git', [...GIT_READ_FLAGS, 'status', '--porcelain', ...pathspec], {
      cwd: this.longTermDir,
      env: gitEnv,
      encoding: 'utf8',
      timeout: GIT_TIMEOUT_MS,
    }).trim();
    if (!status) {
      return { committed: false, reason: 'nothing-to-commit' };
    }
    execFileSync(
      'git',
      [
        ...GIT_WRITE_FLAGS,
        '-c',
        'user.name=dsh-autopilot',
        '-c',
        'user.email=autopilot@local',
        'commit',
        '-q',
        '-m',
        message,
        ...pathspec,
      ],
      { cwd: this.longTermDir, env: gitEnv, stdio: 'pipe', timeout: GIT_TIMEOUT_MS },
    );
    const hash = execFileSync('git', [...GIT_READ_FLAGS, 'rev-parse', '--short', 'HEAD'], {
      cwd: this.longTermDir,
      env: gitEnv,
      encoding: 'utf8',
      timeout: GIT_TIMEOUT_MS,
    }).trim();
    this.auditCache = undefined;
    return { committed: true, hash };
  }

  listGitHistory(limit = 20): MemoryGitCommit[] {
    if (!existsSync(join(this.longTermDir, '.git'))) return [];
    return parseGitLogOutput(this.git(['log', '--all', '-n', String(Math.max(1, Math.min(50, limit))), '--format=%h\t%aI\t%s']));
  }

  private async gitRead(args: string[]): Promise<string> {
    const { stdout } = await execFileAsync('git', [...GIT_READ_FLAGS, ...args], {
      cwd: this.longTermDir, encoding: 'utf8', timeout: GIT_TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024,
    });
    return stdout;
  }

  async listGitHistoryAsync(limit = 20): Promise<MemoryGitCommit[]> {
    if (!existsSync(join(this.longTermDir, '.git'))) return [];
    return parseGitLogOutput(await this.gitRead(['log', '--all', '-n', String(Math.max(1, Math.min(50, limit))), '--format=%h\t%aI\t%s']));
  }

  auditLongTermDirtyState(nowIso = new Date().toISOString()): LongTermAuditResult {
    if (!existsSync(join(this.longTermDir, '.git'))) return buildAuditResult([], '', nowIso);
    const files = parseGitStatusOutput(this.git(['status', '--porcelain', '-uall']));
    const diff = files.length ? [this.git(['diff', '--cached', '--no-color']), this.git(['diff', '--no-color'])].join('\n') : '';
    return buildAuditResult(files, diff, nowIso);
  }

  async auditLongTermDirtyStateAsync(nowIso = new Date().toISOString(), options?: { force?: boolean }): Promise<LongTermAuditResult> {
    if (!existsSync(join(this.longTermDir, '.git'))) return buildAuditResult([], '', nowIso);
    const nowMs = Date.now();
    if (!options?.force && this.auditCache && nowMs < this.auditCache.expiresAt) {
      return this.auditCache.value;
    }
    const files = parseGitStatusOutput(await this.gitRead(['status', '--porcelain', '-uall']));
    const diffs = files.length ? await Promise.all([
      this.gitRead(['diff', '--cached', '--no-color']), this.gitRead(['diff', '--no-color']),
    ]) : [];
    const result = buildAuditResult(files, diffs.join('\n'), nowIso);
    this.auditCache = { value: result, expiresAt: Date.now() + 3_000 };
    return result;
  }

  commitLegacyMigration(paths: string[]): void {
    const message = 'memory(migrate): import v0.3 memory';
    if (this.commitLongTerm(message, paths).committed) return;
    const gitEnv = {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0',
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_LITERAL_PATHSPECS: '1',
    };
    if (!existsSync(join(this.longTermDir, '.git'))) {
      execFileSync('git', [...GIT_WRITE_FLAGS, 'init', '-q'], {
        cwd: this.longTermDir,
        env: gitEnv,
        stdio: 'pipe',
        timeout: GIT_TIMEOUT_MS,
      });
    }
    let hasHead = true;
    try {
      execFileSync('git', [...GIT_READ_FLAGS, 'rev-parse', '--verify', 'HEAD'], {
        cwd: this.longTermDir,
        env: gitEnv,
        stdio: 'pipe',
        timeout: GIT_TIMEOUT_MS,
      });
    } catch {
      hasHead = false;
    }
    // A candidates-only migration changes the inbox, outside Git. Record it once, even across a restart.
    if (hasHead && this.git(['log', '--all', '-1', '--fixed-strings', '--grep=' + message, '--format=%H']).trim()) return;
    this.git(['-c', 'user.name=dsh-autopilot', '-c', 'user.email=autopilot@local',
      'commit', '--allow-empty', '--only', '-qm', message]);
  }

  /** Reverts all uncommitted / untracked unauthorized modifications inside `long_term/`. */
  revertLongTermDirty(nowIso = new Date().toISOString()): LongTermAuditResult {
    const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_NOSYSTEM: '1' };
    if (existsSync(join(this.longTermDir, '.git'))) {
      let hasHead = true;
      try {
        execFileSync('git', [...GIT_READ_FLAGS, 'rev-parse', '--verify', 'HEAD'], {
          cwd: this.longTermDir,
          env: gitEnv,
          stdio: 'pipe',
          timeout: GIT_TIMEOUT_MS,
        });
      } catch {
        hasHead = false;
      }
      if (hasHead) {
        execFileSync('git', [...GIT_WRITE_FLAGS, 'restore', '--source=HEAD', '--staged', '--worktree', '--', '.'], {
          cwd: this.longTermDir,
          env: gitEnv,
          stdio: 'pipe',
          timeout: GIT_TIMEOUT_MS,
        });
        execFileSync('git', [...GIT_WRITE_FLAGS, 'clean', '-fd'], {
          cwd: this.longTermDir,
          env: gitEnv,
          stdio: 'pipe',
          timeout: GIT_TIMEOUT_MS,
        });
      } else {
        // Unborn HEAD has no committed baseline; unstage cleanly without deleting uncommitted files.
        execFileSync('git', [...GIT_WRITE_FLAGS, 'read-tree', '--empty'], {
          cwd: this.longTermDir,
          env: gitEnv,
          stdio: 'pipe',
          timeout: GIT_TIMEOUT_MS,
        });
      }
      this.cache.invalidate();
      this.auditCache = undefined;
    }
    return this.auditLongTermDirtyState(nowIso);
  }

  /** Acknowledges intentional external edits inside `long_term/` by creating a clean Git commit. */
  acknowledgeLongTermDirty(
    message?: string,
    nowIso = new Date().toISOString(),
  ): { committed: boolean; commitHash?: string; audit: LongTermAuditResult } {
    const res = this.commitLongTerm(message?.trim() || 'memory(audit): acknowledge external long_term edit');
    this.cache.invalidate();
    this.auditCache = undefined;
    return {
      committed: res.committed,
      ...(res.hash ? { commitHash: res.hash } : {}),
      audit: this.auditLongTermDirtyState(nowIso),
    };
  }

  /* ------------------------ .md Index & File Editor ----------------------- */

  private walkMarkdown(
    track: MemoryFileEntry['track'],
    visit: (abs: string) => void,
    workspaceKey?: string,
    sharedProfile = false,
  ): void {
    const root = track === 'long_term' ? this.longTermDir : this.runtimeDir;
    const workspaces = join(root, 'workspaces');
    const walk = (dir: string) => {
      if (!existsSync(dir)) return;
      const entries = readdirSync(dir, { withFileTypes: true });
      entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
      for (const entry of entries) {
        const { name } = entry;
        if (name === '.git' || name.endsWith('.tmp') || name.endsWith('.lock')) continue;
        if (workspaceKey) {
          if (dir === root && name !== 'workspaces' && !(sharedProfile && track === 'long_term' && name === 'global')) continue;
          if (dir === workspaces && name !== workspaceKey) continue;
          if (dir === this.longTermGlobalDir && name !== 'user_profile.md') continue;
        }
        const abs = join(dir, name);
        if (entry.isSymbolicLink()) continue;
        if (entry.isDirectory()) walk(abs);
        else if (name.endsWith('.md')) visit(abs);
      }
    };
    walk(root);
  }

  countMarkdownFiles(track: MemoryFileEntry['track']): number {
    let count = 0;
    this.walkMarkdown(track, () => { count += 1; });
    return count;
  }

  listMarkdownIndex(
    trackFilter: MemoryFileEntry['track'] | 'all' = 'all',
    workspaceKey?: string,
    sharedProfile = false,
  ): MemoryFileEntry[] {
    const entries: MemoryFileEntry[] = [];
    for (const track of ['long_term', 'runtime'] as const) {
      if (trackFilter !== 'all' && trackFilter !== track) continue;
      this.walkMarkdown(track, (abs) => {
        const st = statSync(abs, { throwIfNoEntry: false });
        if (!st) return;
        const relPath = toPosixPath(relative(this.stateDir, abs));
        const fallbackName = basename(abs, '.md');
        const meta = this.cache.readParsed(abs, `md-meta-v1:${fallbackName}`, (text) =>
          parseMarkdownMeta(text, fallbackName),
        ) ?? parseMarkdownMeta('', fallbackName);
        const parts = relPath.split('/');
        const scope =
          parts[1] === 'global'
            ? 'global'
            : parts[1] === 'orchestrator'
              ? 'orchestrator'
              : 'workspace';
        const workspaceId = parts[1] === 'workspaces' ? parts[2] : undefined;
        entries.push({
          relPath,
          absPath: abs,
          track,
          scope,
          ...(workspaceId ? { workspaceId } : {}),
          title: meta.title,
          summary: meta.summary,
          ...(meta.headings.length ? { headings: meta.headings } : {}),
          ...(meta.tags.length ? { tags: meta.tags } : {}),
          lineCount: meta.lineCount,
          charCount: meta.charCount,
          updatedAt: st.mtime.toISOString(),
        });
      }, workspaceKey, sharedProfile);
    }
    return entries;
  }

  readMarkdownFile(relPath: string): { relPath: string; absPath: string; content: string; updatedAt: string } | undefined {
    const resolved = this.resolveAllowedMarkdownPath(relPath);
    const content = this.cache.readText(resolved.absPath);
    if (content === undefined) return undefined;
    const st = statSync(resolved.absPath);
    return {
      relPath: resolved.relPath,
      absPath: resolved.absPath,
      content,
      updatedAt: st.mtime.toISOString(),
    };
  }

  writeMarkdownFile(
    relPath: string,
    content: string,
    commitMessage?: string,
  ): { relPath: string; absPath: string; updatedAt: string; committed?: boolean; commitHash?: string } {
    const resolved = this.resolveAllowedMarkdownPath(relPath);
    const nextContent = resolved.track === 'long_term' ? stripTemplateMarker(content) : content;
    if (resolved.relPath.endsWith('/board.md')) {
      const check = validateBoardFrontmatter(nextContent);
      if (!check.valid) throw new Error(check.error);
      withFileLock(`${resolved.absPath}.lock`, () => {
        atomicWriteFile(resolved.absPath, nextContent, this.cache);
      });
    } else {
      atomicWriteFile(resolved.absPath, nextContent, this.cache);
    }

    let committed: boolean | undefined;
    let commitHash: string | undefined;
    if (resolved.track === 'long_term') {
      this.auditCache = undefined;
      const res = this.commitLongTerm(commitMessage?.trim() || `memory(edit): update ${resolved.relPath}`, [
        toPosixPath(relative(this.longTermDir, resolved.absPath)),
      ]);
      committed = res.committed;
      commitHash = res.hash;
    }

    const st = statSync(resolved.absPath);
    return {
      relPath: resolved.relPath,
      absPath: resolved.absPath,
      updatedAt: st.mtime.toISOString(),
      ...(committed !== undefined ? { committed } : {}),
      ...(commitHash ? { commitHash } : {}),
    };
  }

  /* ------------------------ Workspace Board & Logs ------------------------ */

  private mutableFile(relPath: string) {
    const file = this.resolveAllowedMarkdownPath(relPath);
    const protectedFiles = ['long_term/global/persona.md', 'long_term/global/user_profile.md',
      'long_term/global/proactive_policy.md', 'runtime/orchestrator/dispatch_state.md'];
    if (protectedFiles.includes(file.relPath)) throw new Error(`Protected memory file: ${file.relPath}`);
    return file;
  }

  deleteMarkdownFile(relPath: string): { relPath: string } {
    const file = this.mutableFile(relPath);
    const previous = readFileSync(file.absPath, 'utf8');
    const path = relative(this.longTermDir, file.absPath);
    const tracked = file.track === 'long_term' && Boolean(this.git(['ls-files', '--', path]));
    unlinkSync(file.absPath);
    this.cache.invalidate(file.absPath);
    if (file.track === 'long_term') this.auditCache = undefined;
    if (tracked) {
      try {
        this.commitLongTerm(`memory(delete): ${file.relPath}`, [path]);
      } catch (error) {
        atomicWriteFile(file.absPath, previous, this.cache);
        throw error;
      }
    }
    return { relPath: file.relPath };
  }

  renameMarkdownFile(from: string, to: string): { relPath: string } {
    const oldFile = this.mutableFile(from);
    const newFile = this.mutableFile(to);
    if (oldFile.track !== newFile.track) throw new Error('Renamed file must stay on its original track');
    if (existsSync(newFile.absPath)) throw new Error(`Destination already exists: ${to}`);
    if (newFile.relPath.endsWith('/board.md')) {
      const validation = validateBoardFrontmatter(readFileSync(oldFile.absPath, 'utf8'));
      if (!validation.valid) throw new Error(validation.error);
    }
    mkdirSync(dirname(newFile.absPath), { recursive: true });
    const oldPath = relative(this.longTermDir, oldFile.absPath);
    const tracked = oldFile.track === 'long_term' && Boolean(this.git(['ls-files', '--', oldPath]));
    renameSync(oldFile.absPath, newFile.absPath);
    this.cache.invalidate(oldFile.absPath);
    this.cache.invalidate(newFile.absPath);
    if (oldFile.track === 'long_term') {
      this.auditCache = undefined;
      const newPath = relative(this.longTermDir, newFile.absPath);
      try {
        this.commitLongTerm(`memory(rename): ${from} -> ${to}`, tracked ? [oldPath, newPath] : [newPath]);
      } catch (error) {
        renameSync(newFile.absPath, oldFile.absPath);
        throw error;
      }
    }
    return { relPath: newFile.relPath };
  }

  private git(args: string[]): string {
    return execFileSync('git', [...GIT_READ_FLAGS, '-c', 'commit.gpgsign=false', '--literal-pathspecs', ...args], {
      cwd: this.longTermDir, encoding: 'utf8', timeout: GIT_TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  }

  private resolveCommit(hash: string): string {
    if (!/^[0-9a-f]{4,40}$/i.test(hash)) throw new Error(`Invalid commit hash: ${hash}`);
    return this.git(['rev-parse', '--verify', hash + '^{commit}']).trim();
  }

  getGitCommitDiff(hash: string): string {
    return this.git(['show', '--format=fuller', '--no-ext-diff', '--no-color', this.resolveCommit(hash), '--']);
  }

  revertLongTermToCommit(hash: string, relPath?: string): { committed: boolean; hash?: string } {
    const commit = this.resolveCommit(hash);
    const path = relPath === undefined ? '.' : relative(this.longTermDir,
      this.resolveAllowedMarkdownPath(relPath, ['long_term']).absPath);
    // restore uses no-overlay semantics so files introduced after the chosen revision disappear.
    this.git(['restore', '--source=' + commit, '--worktree', '--', path]);
    this.cache.invalidate();
    const tracked = this.git(['ls-files', '-z', '--', path]).split('\0').filter(Boolean);
    const restored = this.git(['ls-tree', '-rz', '--name-only', commit, '--', path]).split('\0').filter(Boolean);
    return this.commitLongTerm(`memory(revert): restore ${relPath || 'long_term'} to ${hash}`,
      [...new Set([...tracked, ...restored])]);
  }

  writeWorkspaceBoard(wsKey: string, meta: BoardMetadata, body: string): string {
    const relPath = `runtime/workspaces/${wsKey}/board.md`;
    this.writeMarkdownFile(relPath, renderBoardDocument(meta, body));
    return relPath;
  }

  /**
   * Writes Agent narrative sections while injecting authoritative YAML metadata projected from `tasks.json`.
   * Strips any frontmatter the caller accidentally included in `narrativeBody`.
   */
  writeWorkspaceBoardNarrative(wsKey: string, narrativeBody: string, projectedMeta: BoardMetadata): string {
    const { body } = parseSimpleFrontmatter(narrativeBody);
    const relPath = `runtime/workspaces/${wsKey}/board.md`;
    this.writeMarkdownFile(relPath, renderBoardDocument(projectedMeta, body));
    return relPath;
  }

  /**
   * Refreshes ONLY the mechanical YAML header of an existing `board.md` from `tasks.json`,
   * preserving Agent narrative sections verbatim. Returns true only if bytes actually changed.
   */
  ensureWorkspaceBoard(wsKey: string, projectedMeta: BoardMetadata): boolean {
    const path = this.resolveAllowedMarkdownPath(`runtime/workspaces/${wsKey}/board.md`).absPath;
    return withFileLock(path + '.lock', () => {
      const existing = this.cache.readText(path);
      const header = renderBoardDocument(projectedMeta, '').trimEnd() + '\n';
      const next = existing === undefined
        ? header + '\n' + readFileSync(new URL('../skills/autopilot-memory/templates/board.md', import.meta.url), 'utf8')
        : header + existing.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
      if (next === existing) return false;
      atomicWriteFile(path, next, this.cache);
      return true;
    });
  }

  getWorkspaceProfileStatus(wsKey: string): { hasProfile: boolean; hasTemplate: boolean; relPath: string; updatedAt?: string } {
    const relPath = `long_term/workspaces/${wsKey}/profile.md`;
    const abs = join(this.longTermWorkspacesDir, wsKey, 'profile.md');
    if (!existsSync(abs)) return { hasProfile: false, hasTemplate: false, relPath };
    try {
      const st = statSync(abs);
      const content = this.cache.readText(abs)?.trim() ?? '';
      const isPlaceholder = isTemplatePlaceholder(content);
      const hasProfile = content.length > 0 && !isPlaceholder;
      return {
        hasProfile,
        hasTemplate: content.length > 0 && isPlaceholder,
        relPath,
        ...(hasProfile ? { updatedAt: st.mtime.toISOString() } : {}),
      };
    } catch {
      return { hasProfile: false, hasTemplate: false, relPath };
    }
  }

  getWorkspaceScaffoldStatus(wsKey: string): {
    boardReady: boolean;
    scratchpadReady: boolean;
    rulesReady: boolean;
    rulesFilled: boolean;
    profileFileReady: boolean;
    profileFilled: boolean;
  } {
    const boardAbs = join(this.runtimeWorkspacesDir, wsKey, 'board.md');
    const scratchpadAbs = join(this.runtimeWorkspacesDir, wsKey, 'scratchpad.md');
    const rulesAbs = join(this.longTermWorkspacesDir, wsKey, 'rules.md');
    const profileAbs = join(this.longTermWorkspacesDir, wsKey, 'profile.md');
    const rulesText = this.cache.readText(rulesAbs);
    const profileText = this.cache.readText(profileAbs);
    return {
      boardReady: existsSync(boardAbs),
      scratchpadReady: existsSync(scratchpadAbs),
      rulesReady: existsSync(rulesAbs),
      rulesFilled: Boolean(rulesText && !isTemplatePlaceholder(rulesText)),
      profileFileReady: existsSync(profileAbs),
      profileFilled: Boolean(profileText && !isTemplatePlaceholder(profileText)),
    };
  }

  /**
   * Zero-token idempotent scaffold: ensures all 4 global memory files and all 4 per-workspace
   * template files (`profile.md`, `rules.md`, `board.md`, `scratchpad.md`) exist without overwriting
   * existing content, batching newly created `long_term/` files into one single Git commit.
   */
  ensureWorkspaceScaffold(workspaces: ReadonlyArray<{ wsKey: string; meta: BoardMetadata }>): {
    createdFiles: string[];
    committed?: boolean;
    commitHash?: string;
  } {
    const createdFiles: string[] = [];
    const createdLongTermPaths: string[] = [];

    const globalSeeds: Array<[string, string, boolean]> = [
      [join(this.longTermGlobalDir, 'persona.md'), DEFAULT_PERSONA_MD, true],
      [join(this.longTermGlobalDir, 'user_profile.md'), DEFAULT_USER_PROFILE_MD, true],
      [join(this.longTermGlobalDir, 'proactive_policy.md'), DEFAULT_PROACTIVE_POLICY_MD, true],
      [join(this.runtimeOrchestratorDir, 'dispatch_state.md'), loadBundledTemplate('dispatch_state.md', DEFAULT_DISPATCH_STATE_MD), false],
    ];
    for (const [abs, content, isLongTerm] of globalSeeds) {
      if (!existsSync(abs)) {
        atomicWriteFile(abs, content, this.cache);
        createdFiles.push(toPosixPath(relative(this.stateDir, abs)));
        if (isLongTerm) createdLongTermPaths.push(toPosixPath(relative(this.longTermDir, abs)));
      }
    }

    const profileTplBody = loadBundledTemplate('profile.md', '## 项目定位\n- （待 AI 填充）\n');
    const profileTpl = profileTplBody.includes(TEMPLATE_MARKER)
      ? profileTplBody
      : `${TEMPLATE_MARKER}\n${profileTplBody}`;
    const rulesTplRaw = loadBundledTemplate('rules.md', DEFAULT_RULES_TEMPLATE_MD);
    const rulesTpl = rulesTplRaw.includes(TEMPLATE_MARKER)
      ? rulesTplRaw
      : `${TEMPLATE_MARKER}\n${rulesTplRaw}`;
    const scratchpadTpl = loadBundledTemplate('scratchpad.md', '# 工作区调研笔记与排错草稿 (Scratchpad)\n');

    for (const { wsKey, meta } of workspaces) {
      const boardExisted = existsSync(join(this.runtimeWorkspacesDir, wsKey, 'board.md'));
      this.ensureWorkspaceBoard(wsKey, meta);
      if (!boardExisted) createdFiles.push(`runtime/workspaces/${wsKey}/board.md`);

      const scratchpadAbs = join(this.runtimeWorkspacesDir, wsKey, 'scratchpad.md');
      if (!existsSync(scratchpadAbs)) {
        atomicWriteFile(scratchpadAbs, scratchpadTpl, this.cache);
        createdFiles.push(`runtime/workspaces/${wsKey}/scratchpad.md`);
      }

      const profileAbs = join(this.longTermWorkspacesDir, wsKey, 'profile.md');
      if (!existsSync(profileAbs)) {
        atomicWriteFile(profileAbs, profileTpl, this.cache);
        createdFiles.push(`long_term/workspaces/${wsKey}/profile.md`);
        createdLongTermPaths.push(`workspaces/${wsKey}/profile.md`);
      }

      const rulesAbs = join(this.longTermWorkspacesDir, wsKey, 'rules.md');
      if (!existsSync(rulesAbs)) {
        atomicWriteFile(rulesAbs, rulesTpl, this.cache);
        createdFiles.push(`long_term/workspaces/${wsKey}/rules.md`);
        createdLongTermPaths.push(`workspaces/${wsKey}/rules.md`);
      }
    }

    let committed: boolean | undefined;
    let commitHash: string | undefined;
    if (createdLongTermPaths.length > 0) {
      this.auditCache = undefined;
      try {
        const res = this.commitLongTerm('memory(init): scaffold workspace templates', createdLongTermPaths);
        committed = res.committed;
        commitHash = res.hash;
      } catch (error) {
        if (!isGitMissing(error)) throw error;
        committed = false;
      }
    }

    return {
      createdFiles,
      ...(committed !== undefined ? { committed } : {}),
      ...(commitHash ? { commitHash } : {}),
    };
  }

  appendSessionTurnsDelta(source: JournalSource, turns: SessionTurn[], timestamp: string): void {
    appendSessionTurnsDelta(this.runtimeDir, source, turns, timestamp);
  }

  appendSessionTurn(
    wsKey: string,
    sessionId: string,
    record: { role: string; text: string; timestamp?: string },
  ): { eventId: number; filePath: string } {
    const filePath = join(this.runtimeWorkspacesDir, wsKey, 'sessions', `${sessionId}.jsonl`);
    mkdirSync(join(this.runtimeWorkspacesDir, wsKey, 'sessions'), { recursive: true });
    let nextEventId = 1;
    if (existsSync(filePath)) {
      const text = this.cache.readText(filePath) ?? '';
      const lines = text.trim().split(/\r?\n/).filter(Boolean);
      if (lines.length > 0) {
        try {
          const last = JSON.parse(lines[lines.length - 1]!) as { event_id?: number };
          if (typeof last.event_id === 'number') nextEventId = last.event_id + 1;
        } catch {
          nextEventId = lines.length + 1;
        }
      }
    }
    const line = JSON.stringify({
      event_id: nextEventId,
      turn_complete: true,
      role: record.role,
      text: record.text,
      timestamp: record.timestamp ?? new Date().toISOString(),
    });
    appendFileSync(filePath, `${line}\n`, 'utf8');
    this.cache.invalidate(filePath);
    return { eventId: nextEventId, filePath };
  }

  /* ------------------------- Proposal Cards (inbox) ----------------------- */

  private proposalPath(dir: string, id: string): string {
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw new Error(`Invalid proposal ID: ${id}`);
    const path = join(dir, id + '.md');
    if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error('Invalid proposal symlink');
    return path;
  }

  private moveProposal(from: string, to: string, card: MemoryProposalCard, previous: string): void {
    if (existsSync(to)) throw new Error(`Proposal already exists: ${card.filePath}`);
    const updated = serializeProposalCard(card);
    atomicWriteFile(from, updated, this.cache);
    try {
      renameSync(from, to);
    } catch (error) {
      atomicWriteFile(from, previous, this.cache);
      throw error;
    }
    this.cache.invalidate(from);
    this.cache.markWritten(to, updated);
  }

  annotateProposalProject(card: MemoryProposalCard, cwd: string): void {
    const dir = card.status === 'pending' ? this.pendingDir : this.archivedDir;
    atomicWriteFile(this.proposalPath(dir, card.candidateId), serializeProposalCard({ ...card, suggestedProject: cwd }), this.cache);
  }

  restoreArchivedProposal(candidateId: string): MemoryProposalCard {
    const path = this.proposalPath(this.archivedDir, candidateId);
    const raw = readFileSync(path, 'utf8');
    const dest = this.proposalPath(this.pendingDir, candidateId);
    if (existsSync(dest)) throw new Error(`Proposal already pending: ${candidateId}`);
    const card = parseProposalCard(raw, `inbox/pending/${candidateId}.md`, candidateId, statSync(path).mtime.toISOString());
    card.status = 'pending';
    this.moveProposal(path, dest, card, raw);
    return card;
  }

  countPendingProposals(): number {
    if (!existsSync(this.pendingDir)) return 0;
    let count = 0;
    for (const name of readdirSync(this.pendingDir)) {
      if (name.endsWith('.md')) count += 1;
    }
    return count;
  }

  listProposals(bucket: 'pending' | 'archived' = 'pending', limit?: number): MemoryProposalCard[] {
    const dir = bucket === 'pending' ? this.pendingDir : this.archivedDir;
    if (!existsSync(dir)) return [];
    const names = readdirSync(dir).filter((f) => f.endsWith('.md')).sort().reverse();
    const targetNames = typeof limit === 'number' && limit > 0 ? names.slice(0, limit) : names;
    const cards: MemoryProposalCard[] = [];
    for (const name of targetNames) {
      const abs = join(dir, name);
      const raw = this.cache.readText(abs);
      if (!raw) continue;
      const st = statSync(abs);
      const rel = toPosixPath(relative(this.stateDir, abs));
      cards.push(parseProposalCard(raw, rel, basename(name, '.md'), st.mtime.toISOString()));
    }
    return cards;
  }

  createProposal(input: {
    candidateId?: string;
    suggestedProject?: string;
    sourceSession: string;
    suggestedTarget: string;
    suggestedSection?: string;
    action?: MemoryProposalAction;
    content: string;
    evidence?: string;
    createdAt?: string;
  }): MemoryProposalCard {
    const candidateId = input.candidateId?.trim() || `cand_${randomUUID().slice(0, 8)}`;
    const abs = this.proposalPath(this.pendingDir, candidateId);
    if (existsSync(abs) || existsSync(this.proposalPath(this.archivedDir, candidateId))) throw new Error(`Proposal ID already exists: ${candidateId}`);
    const rel = toPosixPath(relative(this.stateDir, abs));
    const card: MemoryProposalCard = {
      candidateId,
      ...(input.suggestedProject ? { suggestedProject: input.suggestedProject } : {}),
      sourceSession: input.sourceSession.trim() || 'autopilot',
      suggestedTarget: this.resolveAllowedMarkdownPath(input.suggestedTarget, ['long_term']).relPath,
      ...(input.suggestedSection?.trim() ? { suggestedSection: input.suggestedSection.trim() } : {}),
      action: input.action ?? 'append',
      status: 'pending',
      content: input.content.trim(),
      ...(input.evidence?.trim() ? { evidence: input.evidence.trim() } : {}),
      filePath: rel,
      createdAt: input.createdAt ?? new Date().toISOString(),
    };
    atomicWriteFile(abs, serializeProposalCard(card), this.cache);
    return card;
  }

  approveProposal(
    candidateId: string,
    overrides?: {
      target?: string;
      section?: string;
      action?: MemoryProposalAction;
      content?: string;
    },
  ): { card: MemoryProposalCard; target: string; committed?: boolean; commitHash?: string } {
    const pendingAbs = this.proposalPath(this.pendingDir, candidateId);
    const raw = this.cache.readText(pendingAbs);
    if (!raw) throw new Error(`Proposal card not found: ${candidateId}`);
    const st = statSync(pendingAbs);
    const card = parseProposalCard(raw, toPosixPath(relative(this.stateDir, pendingAbs)), candidateId, st.mtime.toISOString());

    const targetRel = overrides?.target?.trim() || card.suggestedTarget;
    const resolved = this.resolveAllowedMarkdownPath(targetRel, ['long_term']);
    const action = overrides?.action ?? card.action;
    const section = overrides?.section !== undefined ? overrides.section : card.suggestedSection;
    const content = overrides?.content?.trim() || card.content;

    const previous = this.cache.readText(resolved.absPath);
    const rawExisting = previous ?? '';
    const existing = isTemplatePlaceholder(rawExisting)
      ? (action === 'new_file' || resolved.relPath.endsWith('/profile.md') ? '' : stripTemplateMarker(rawExisting))
      : rawExisting;
    const updated = applySectionEdit(existing, content, action, section);
    let writeRes;
    try {
      writeRes = this.writeMarkdownFile(resolved.relPath, updated, `memory(approve): ${candidateId} -> ${resolved.relPath}`);
    } catch (error) {
      // Undo our write if Git failed, so retrying an append applies it exactly once.
      if (this.cache.readText(resolved.absPath) === stripTemplateMarker(updated)) {
        if (previous === undefined) {
          unlinkSync(resolved.absPath);
          this.cache.invalidate(resolved.absPath);
        } else {
          atomicWriteFile(resolved.absPath, previous, this.cache);
        }
      }
      throw error;
    }

    const archivedCard = this.archiveProposal(candidateId, 'approved', {
      suggestedTarget: resolved.relPath, suggestedSection: section, action, content,
    });

    return {
      card: archivedCard,
      target: resolved.relPath,
      committed: writeRes.committed,
      commitHash: writeRes.commitHash,
    };
  }

  rejectProposal(candidateId: string): MemoryProposalCard {
    return this.archiveProposal(candidateId, 'rejected');
  }

  archiveProposal(candidateId: string, status: 'approved' | 'rejected', overrides: Partial<Pick<MemoryProposalCard, 'content' | 'suggestedTarget' | 'suggestedSection' | 'action'>> = {}): MemoryProposalCard {
    const pendingAbs = this.proposalPath(this.pendingDir, candidateId);
    const raw = this.cache.readText(pendingAbs);
    if (!raw) throw new Error(`Proposal card not found: ${candidateId}`);
    const st = statSync(pendingAbs);
    const card = parseProposalCard(raw, toPosixPath(relative(this.stateDir, pendingAbs)), candidateId, st.mtime.toISOString());

    const archivedCard: MemoryProposalCard = {
      ...card,
      ...overrides, status,
      filePath: `inbox/archived/${candidateId}.md`,
    };
    this.moveProposal(pendingAbs, this.proposalPath(this.archivedDir, candidateId), archivedCard, raw);
    return archivedCard;
  }

  /* ----------------------- Search & Context Reading ----------------------- */

  readGlobalStaticFiles(): { persona: string; userProfile: string; proactivePolicy: string } {
    return {
      persona: (this.cache.readText(join(this.longTermGlobalDir, 'persona.md')) ?? '').trim(),
      userProfile: (this.cache.readText(join(this.longTermGlobalDir, 'user_profile.md')) ?? '').trim(),
      proactivePolicy: (this.cache.readText(join(this.longTermGlobalDir, 'proactive_policy.md')) ?? '').trim(),
    };
  }

  readWorkspaceLongTermRules(wsKey: string): string {
    const text = (this.cache.readText(join(this.longTermWorkspacesDir, wsKey, 'rules.md')) ?? '').trim();
    return isTemplatePlaceholder(text) ? '' : text;
  }

  readDispatchState(): string {
    return (this.cache.readText(join(this.runtimeOrchestratorDir, 'dispatch_state.md')) ?? '').trim();
  }

  readWorkspaceBoard(wsKey: string): { content: string; updatedAtMs: number; relPath: string } | undefined {
    const abs = join(this.runtimeWorkspacesDir, wsKey, 'board.md');
    const content = this.cache.readText(abs)?.trim();
    if (!content) return undefined;
    try {
      const st = statSync(abs);
      return {
        content,
        updatedAtMs: st.mtimeMs,
        relPath: `runtime/workspaces/${wsKey}/board.md`,
      };
    } catch {
      return undefined;
    }
  }

  readWorkspaceProfiles(): Array<{ relPath: string; workspaceId: string; content: string }> {
    if (!existsSync(this.longTermWorkspacesDir)) return [];
    const out: Array<{ relPath: string; workspaceId: string; content: string }> = [];
    for (const wsId of readdirSync(this.longTermWorkspacesDir).sort()) {
      const abs = join(this.longTermWorkspacesDir, wsId, 'profile.md');
      const content = this.cache.readText(abs)?.trim();
      if (!content || isTemplatePlaceholder(content)) continue;
      out.push({
        relPath: `long_term/workspaces/${wsId}/profile.md`,
        workspaceId: wsId,
        content,
      });
    }
    return out;
  }

  /**
   * Controlled Agent write to System A (`runtime/` ONLY).
   * Rejects `long_term/` and `inbox/` paths unconditionally; supports `overwrite`, `append`, and `replace_section`.
   */
  writeRuntimeMarkdown(
    relPath: string,
    content: string,
    options?: { mode?: RuntimeWriteMode; section?: string },
  ): { relPath: string; absPath: string; updatedAt: string } {
    const resolved = this.resolveAllowedMarkdownPath(relPath, ['runtime']);
    const mode = options?.mode ?? 'overwrite';
    const existing = this.cache.readText(resolved.absPath) ?? '';
    let nextContent: string;
    if (mode === 'overwrite') {
      nextContent = content.trimEnd() + '\n';
    } else if (mode === 'replace_section') {
      nextContent = applySectionEdit(existing, content, 'replace_section', options?.section);
    } else {
      nextContent = applySectionEdit(existing, content, 'append', options?.section);
    }
    const saved = this.writeMarkdownFile(resolved.relPath, nextContent);
    return { relPath: saved.relPath, absPath: saved.absPath, updatedAt: saved.updatedAt };
  }

  /**
   * Unified L0 index + L1 scoped search backing `autopilot_memory_find`.
   * Always includes `absPath` so agents read full sections via DSH's native read-file/grep tools.
   */
  findMarkdown(options?: {
    query?: string;
    track?: 'long_term' | 'runtime' | 'all';
    workspaceId?: string;
    allowedWorkspaceKey?: string;
    includeMaster?: boolean;
    updatedWithinDays?: number;
    limit?: number;
    nowMs?: number;
  }): MemoryFindResult {
    const track = options?.track ?? 'all';
    const nowMs = options?.nowMs ?? Date.now();
    const cutoffMs =
      typeof options?.updatedWithinDays === 'number' && options.updatedWithinDays > 0
        ? nowMs - options.updatedWithinDays * 24 * 60 * 60 * 1000
        : undefined;

    const allEntries = this.listMarkdownIndex(
      track, options?.allowedWorkspaceKey || options?.workspaceId, Boolean(options?.allowedWorkspaceKey),
    );
    const scoped = allEntries.filter((entry) => {
      if (options?.includeMaster === false && entry.relPath === 'long_term/global/persona.md') return false;
      if (track !== 'all' && entry.track !== track) return false;
      if (options?.allowedWorkspaceKey) {
        // Worker isolation: own workspace + global user_profile.md only
        const isOwnWs = entry.workspaceId === options.allowedWorkspaceKey;
        const isSharedProfile = entry.relPath === 'long_term/global/user_profile.md';
        if (!isOwnWs && !isSharedProfile) return false;
      }
      if (options?.workspaceId && entry.workspaceId !== options.workspaceId) return false;
      if (cutoffMs !== undefined) {
        const mtime = Date.parse(entry.updatedAt);
        if (Number.isFinite(mtime) && mtime < cutoffMs) return false;
      }
      return true;
    });

    const rawQuery = options?.query?.trim();
    if (!rawQuery) {
      const limit = Math.max(1, Math.min(50, options?.limit ?? 20));
      return {
        mode: 'index',
        totalScanned: scoped.length,
        entries: scoped.slice(0, limit),
      };
    }

    const phrase = rawQuery.normalize('NFKC').toLowerCase();
    const tokens = new Set<string>();
    for (const run of phrase.match(/\p{Script=Han}+|\p{N}+(?:[.,]\p{N}+)*%?|(?:(?!\p{Script=Han})[\p{L}\p{N}_])+/gu) ?? []) {
      if (/^\p{Script=Han}/u.test(run)) {
        const chars = [...run];
        if (chars.length === 1) tokens.add(run);
        for (let i = 1; i < chars.length; i++) tokens.add(chars[i - 1] + chars[i]);
      } else tokens.add(run);
    }
    const limit = Math.max(1, Math.min(30, options?.limit ?? 8));

    const hits: MemoryFindHit[] = [];
    for (const entry of scoped) {
      const content = this.cache.readText(entry.absPath) ?? '';
      const lower = content.normalize('NFKC').toLowerCase();
      const pathLower = entry.relPath.toLowerCase();
      const titleLower = entry.title.toLowerCase();
      const headingsLower = (entry.headings ?? []).map((h) => h.toLowerCase());
      const tagsLower = (entry.tags ?? []).map((t) => t.toLowerCase());

      const phraseIndex = lower.indexOf(phrase);
      let score = phraseIndex >= 0 ? 6 + tokens.size * 2 : 0;
      let firstIdx = phraseIndex;
      let matchedHeading: string | undefined;

      for (const token of tokens) {
        if (pathLower.includes(token) || titleLower.includes(token)) score += 4;
        if (tagsLower.some((t) => t.includes(token))) score += 4;
        const hIdx = headingsLower.findIndex((h) => h.includes(token));
        if (hIdx >= 0) {
          score += 3;
          if (!matchedHeading) matchedHeading = entry.headings?.[hIdx];
        }
        const idx = lower.indexOf(token);
        if (idx >= 0) {
          score += 2;
          if (phraseIndex < 0 && (firstIdx < 0 || idx < firstIdx)) firstIdx = idx;
        }
      }

      if (score > 0) {
        const start = firstIdx >= 0 ? Math.max(0, firstIdx - 60) : 0;
        const snippet = content.slice(start, start + 300).trim();
        if (!matchedHeading && firstIdx >= 0) {
          matchedHeading = findNearestHeading(content, firstIdx);
        }
        hits.push({
          relPath: entry.relPath,
          absPath: entry.absPath,
          track: entry.track,
          scope: entry.scope,
          ...(entry.workspaceId ? { workspaceId: entry.workspaceId } : {}),
          title: entry.title,
          ...(matchedHeading ? { matchedHeading } : {}),
          score,
          snippet,
          updatedAt: entry.updatedAt,
        });
      }
    }

    return {
      mode: 'search',
      totalScanned: scoped.length,
      hits: hits.sort((a, b) => b.score - a.score).slice(0, limit),
    };
  }
}
