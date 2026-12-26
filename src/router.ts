import { randomUUID } from 'node:crypto';
import { basename } from 'node:path';
import { countTrueCompactionEvents, MasterContextSync } from './context-sync.ts';
import type { EventInbox } from './inbox.ts';
import type { MemoryManager } from './memory.ts';
import {
  buildDistillPrompt,
  buildTriagePrompt,
  buildWorkerPrompt,
  buildWorkspaceProfileProposalPrompt,
  formatInboxBatch,
  formatTriageEscalation,
} from './prompts.ts';
import { isOpenTask, normalizeProjectCwd, projectKeyForCwd, type AutopilotStore } from './store.ts';
import { formatScheduleRule, isOneShotSchedule } from './schedule.ts';
import { commitDistillCursor, pendingJournals } from './session-journal.ts';
import { renderBundledSkillsBlock, resolveEffectiveSkills } from './skills.ts';
import { MasterTelemetry } from './telemetry.ts';
import { DISTILL_SESSION_PREFIX, isDistillSessionId, isTriageSessionId, TriageCoordinator } from './triage.ts';
import type {
  BootstrapStatus,
  CompiledMasterContext,
  Disposer,
  DshAgent,
  DshContext,
  DshPromptMode,
  DshScheduleService,
  DshSessionEvent,
  DshSessionListEntry,
  DshSessionPersistenceSnapshot,
  DshToolSpec,
  InboxEvent,
  KanbanColumn,
  MasterContextSyncConfig,
  MasterContextSyncResult,
  MasterTelemetrySnapshot,
  MasterTelemetrySummary,
  ModelSelectionSpec,
  SnoozeAction,
  Task,
  TaskScheduleBinding,
  TaskStatus,
  TaskView,
  TriageVerdict,
  UnmanagedSessionSummary,
  WorkspaceProfileStatus,
  WorkspaceSummary,
} from './types.ts';

const DISTILL_TRANSCRIPT_MAX_CHARS = 14_000;

function extractProfileHint(content: string): string | undefined {
  const cleaned = content.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').trim();
  if (!cleaned) return undefined;
  const locMatch = /(?:^|\r?\n)##\s*项目定位\s*\r?\n([\s\S]*?)(?=\r?\n#{1,6}\s+|$)/.exec(cleaned);
  const block = (locMatch?.[1] ?? cleaned).trim();
  const line = block
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith('<!--') && !l.startsWith('>'));
  if (!line) return undefined;
  const plain = line
    .replace(/^[-*•]\s+/, '')
    .replace(/[`*_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain || /待\s*AI\s*协作沉淀|待补充/.test(plain)) return undefined;
  return plain.length > 96 ? `${plain.slice(0, 95).trimEnd()}…` : plain;
}

export interface TranscriptTurn {
  role: string;
  text: string;
}

export interface WorkerReportInput {
  status: 'done' | 'blocked' | 'need_input' | 'progress';
  summary: string;
  ask?: string;
  options?: string[];
  deliverables?: string[];
}

export interface CreateTaskInput {
  title: string;
  prompt: string;
  description?: string;
  cwd?: string;
  deadline?: string;
  nextNudgeAt?: string;
  priority?: number;
  model?: ModelSelectionSpec;
  skills?: string[];
  startMode?: 'running' | 'later' | 'triage';
  snoozeAction?: SnoozeAction;
  schedule?: TaskScheduleBinding;
}

function extractTextFromContent(content: unknown): string {
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (!part || typeof part !== 'object') return '';
        const block = part as { type?: unknown; text?: unknown };
        // Skip internal reasoning blocks or non-text blocks; only keep visible text blocks.
        if (block.type !== undefined && block.type !== 'text') return '';
        return typeof block.text === 'string' ? block.text : '';
      })
      .filter(Boolean)
      .join('\n')
      .trim();
  }
  return '';
}

function extractFlatText(event: DshSessionEvent): string {
  if (typeof event.text === 'string') return event.text.trim();
  return extractTextFromContent(event.content);
}

function formatErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message || error.name;
  if (error && typeof error === 'object') {
    const obj = error as { message?: unknown; code?: unknown };
    if (typeof obj.message === 'string' && obj.message.trim()) return obj.message;
    if (typeof obj.code === 'string' && obj.code.trim()) return obj.code;
  }
  return String(error ?? '未知执行错误');
}

/** Projects live agent runtime status + persistent Task fields into the 5 Kanban columns (including Triage). */
export function projectTaskView(task: Task, running: boolean, _nowMs = Date.now()): TaskView {
  let column: KanbanColumn;
  if (task.status === 'done') {
    column = 'done';
  } else if (running) {
    column = 'running';
  } else if (task.status === 'triage') {
    column = 'triage';
  } else if (task.attention || task.status === 'waiting_user' || Boolean(task.lastError)) {
    column = 'needs_you';
  } else {
    column = 'later';
  }
  return { ...task, running, column };
}

/**
 * Extracts clean human/assistant conversation turns from DSH's append-only session event stream.
 * Supports DSH's canonical `SessionEvent` envelope (`user/message` with `data: UserMessage`,
 * `assistant/message` with `data.message: AssistantMessage`) as well as flat mock events.
 */
export function extractTurns(events: readonly DshSessionEvent[]): TranscriptTurn[] {
  const turns: TranscriptTurn[] = [];
  for (const event of events) {
    if (event.type === 'user/message') {
      if (event.data && typeof event.data === 'object') {
        const sourceKind = event.data.source?.kind;
        // Skip synthetic context injections (e.g. runtime-context snapshots); keep real user prompts.
        if (sourceKind !== undefined && sourceKind !== 'user') continue;
        const text = extractTextFromContent(event.data.content) || extractFlatText(event);
        if (text) turns.push({ role: 'user', text });
        continue;
      }
      const text = extractFlatText(event);
      if (text) turns.push({ role: 'user', text });
      continue;
    }

    if (event.type === 'assistant/message') {
      const content = event.data?.message?.content ?? event.data?.content;
      const text = extractTextFromContent(content) || extractFlatText(event);
      if (text) turns.push({ role: 'assistant', text });
      continue;
    }

    if (event.role === 'user' || event.role === 'assistant') {
      const text = extractFlatText(event);
      if (text) turns.push({ role: event.role, text });
    }
  }
  return turns;
}

export interface RouterOptions {
  ctx: DshContext;
  store: AutopilotStore;
  inbox: EventInbox;
  memory: MemoryManager;
  telemetry?: MasterTelemetry;
  contextSync?: MasterContextSyncConfig;
  triageModel?: ModelSelectionSpec;
  memoryModel?: ModelSelectionSpec;
  triageEnabled?: boolean;
  masterSessionId: string;
  masterTitle: string;
  masterCwd: string;
  defaultCwd: string;
  wakeMasterOnWorkerDone?: boolean;
  now: () => Date;
  toolsFor: (role: 'master' | 'worker' | 'triage' | 'distill' | 'consolidate', task?: Task, sessionId?: string) => DshToolSpec[];
}

/**
 * Orchestrates the Master session and isolated per-task DSH Worker sessions.
 * Projects live runtime status onto persistent tasks and emits change notifications for SSE clients.
 */
export class SessionRouter {
  private readonly options: RouterOptions;
  private readonly telemetry: MasterTelemetry;
  private readonly contextSync: MasterContextSync;
  private readonly triage = new TriageCoordinator();
  private readonly claimedJournals = new Set<string>();
  private readonly distillCompletions = new Map<string, (success: boolean) => void>();
  private readonly activeDistillSessions = new Map<string, 'distill' | 'consolidate'>();
  private readonly agentDisposers = new Map<string, Disposer[]>();
  private readonly workerFrozenPrompts = new Map<string, { text: string; compactionCount: number; eventCount: number }>();
  private readonly lifecycleDisposers: Disposer[] = [];
  private readonly lastReportedTurnCount = new Map<string, number>();
  private readonly structuredReportedSessions = new Set<string>();
  private readonly erroredInCurrentRun = new Set<string>();
  private readonly changeListeners = new Set<(event: { reason: string; at: string }) => void>();
  private masterSendChain: Promise<void> = Promise.resolve();

  constructor(options: RouterOptions) {
    this.options = options;
    this.telemetry = options.telemetry ?? new MasterTelemetry(options.store.stateDir, options.now);
    this.contextSync = new MasterContextSync({
      store: options.store,
      memory: options.memory,
      listWorkspaces: (tasks) => this.listWorkspaces(tasks),
      listOpenTasks: () => this.listTaskViews({ status: 'open' }),
      listUnmanagedSessions: () => this.listUnmanagedSessions(),
      now: options.now,
      config: options.contextSync,
    });
  }

  get masterSessionId(): string {
    return this.options.masterSessionId;
  }

  get masterCwd(): string {
    return this.options.masterCwd;
  }

  get defaultCwd(): string {
    return this.options.store.readSettings().defaultCwd ?? this.options.defaultCwd;
  }

  subscribe(listener: (event: { reason: string; at: string }) => void): Disposer {
    this.changeListeners.add(listener);
    return () => {
      this.changeListeners.delete(listener);
    };
  }

  notifyExternalChange(reason: string): void {
    const event = { reason, at: this.options.now().toISOString() };
    for (const listener of this.changeListeners) {
      try {
        listener(event);
      } catch {
        // SSE listener error must not break router operations.
      }
    }
  }

  install(): void {
    const { ctx } = this.options;
    this.lifecycleDisposers.push(
      ctx.on('agent/created', ({ agent }) => {
        if (this.decorate(agent)) {
          this.notifyExternalChange('agent-created');
        }
      }),
      ctx.on('agent/disposed', ({ agent }) => {
        this.finishDistill(agent.id, false);
        const interrupted = this.triage.failRun(agent.id);
        if (interrupted) this.options.inbox.release(interrupted.batch);
        const wasManaged = this.agentDisposers.has(agent.id);
        this.releaseAgent(agent.id);
        if (agent.id === this.masterSessionId) this.contextSync.resetSession();
        if (interrupted || wasManaged) {
          this.notifyExternalChange('agent-disposed');
        }
      }),
      ctx.on('agent/status', ({ agent, status }) => {
        const managed = this.isManagedSessionId(agent.id);
        if (status === 'running') {
          if (!managed) return;
          this.structuredReportedSessions.delete(agent.id);
          this.erroredInCurrentRun.delete(agent.id);
          if (agent.id === this.masterSessionId) {
            this.telemetry.onMasterRunStart();
          } else if (!isTriageSessionId(agent.id) && !isDistillSessionId(agent.id)) {
            const task = this.options.store.getTaskBySession(agent.id);
            if (task) this.syncWorkspaceBoard(task.cwd);
          }
          this.notifyExternalChange('agent-status');
          return;
        }
        if (status === 'idle') {
          if (!managed) return;
          void this.onAgentIdle(agent).catch((error) => {
            ctx.logger?.warn?.('[dsh-autopilot] idle handler failed:', error);
          });
          this.notifyExternalChange('agent-status');
        }
      }),
      ctx.on('agent/error', ({ agent, error }) => {
        this.onAgentError(agent, error);
      }),
    );

    if (ctx.agents.list) {
      const agents = ctx.agents.list();
      if (agents.length) {
        const taskBySession = new Map(this.options.store.listTasks().map((task) => [task.sessionId, task]));
        for (const agent of agents) this.decorate(agent, taskBySession);
      }
    } else {
      const existingMaster = ctx.agents.get(this.masterSessionId);
      if (existingMaster) this.decorate(existingMaster);
    }
  }

  dispose(): void {
    for (const run of this.triage.clearRuns()) {
      this.options.inbox.release(run.batch);
      void this.cleanupTriageSession(run.sessionId);
    }
    for (const sessionId of [...this.activeDistillSessions.keys()]) {
      this.activeDistillSessions.delete(sessionId);
      void this.cleanupTriageSession(sessionId);
    }
    for (const dispose of this.lifecycleDisposers.splice(0).reverse()) dispose();
    for (const sessionId of [...this.agentDisposers.keys()]) this.releaseAgent(sessionId);
    this.workerFrozenPrompts.clear();
    this.changeListeners.clear();
  }

  /* --------------------------- Task Projections --------------------------- */

  private isManagedSessionId(sessionId: string): boolean {
    return (
      sessionId === this.masterSessionId ||
      this.agentDisposers.has(sessionId) ||
      isTriageSessionId(sessionId) ||
      isDistillSessionId(sessionId) ||
      Boolean(this.options.store.getTaskBySession(sessionId))
    );
  }

  getOptionalScheduleService(override?: DshScheduleService): DshScheduleService | undefined {
    if (override) return override;
    const { ctx } = this.options;
    const fromGet = ctx.get?.('schedule') as DshScheduleService | undefined;
    if (fromGet !== undefined) return fromGet;
    try {
      return ctx.schedule;
    } catch {
      return undefined;
    }
  }

  isSessionRunning(sessionId: string): boolean {
    return this.options.ctx.agents.get(sessionId)?.status === 'running';
  }

  listWorkspaces(openTasks = this.listTaskViews({ status: 'open' })): WorkspaceSummary[] {
    const raw = this.options.ctx.workspaceRegistry.list?.() ?? [];
    const counts = new Map<string, { total: number; running: number; needsYou: number }>();
    for (const task of openTasks) {
      if (!isOpenTask(task)) continue;
      const cwd = normalizeProjectCwd(task.cwd);
      const count = counts.get(cwd) ?? { total: 0, running: 0, needsYou: 0 };
      count.total++;
      if (task.running) count.running++;
      if (task.column === 'needs_you') count.needsYou++;
      counts.set(cwd, count);
    }
    const profileHints = new Map<string, string>();
    for (const profile of this.options.memory.dual.readWorkspaceProfiles()) {
      const hint = extractProfileHint(profile.content);
      if (hint) profileHints.set(profile.workspaceId, hint);
    }
    const masterNormalized = normalizeProjectCwd(this.options.masterCwd);
    const seen = new Set<string>();
    const out: WorkspaceSummary[] = [];

    for (const ws of raw) {
      if (!ws.path?.trim()) continue;
      const normalized = normalizeProjectCwd(ws.path);
      // Exclude Master's dedicated internal agent_home directory from user-facing project workspaces.
      if (normalized === masterNormalized) continue;
      if (seen.has(normalized)) continue;
      seen.add(normalized);

      const count = counts.get(normalized);
      const summaryParts: string[] = [];
      if (count) {
        const later = count.total - count.running - count.needsYou;
        if (count.running) summaryParts.push(`${count.running} 运行中`);
        if (count.needsYou) summaryParts.push(`${count.needsYou} 待处理`);
        if (later > 0) summaryParts.push(`${later} 排期/分诊`);
      }
      const profileHint = profileHints.get(projectKeyForCwd(normalized));

      out.push({
        id: ws.id,
        path: ws.path,
        ...(ws.title ? { title: ws.title } : {}),
        ...(profileHint ? { profileHint } : {}),
        ...(summaryParts.length ? { boardSummary: summaryParts.join(', ') } : {}),
      });
    }
    return out;
  }

  /** Resolves an explicit or fuzzy workspace reference (path, title, id, or basename) to a registered cwd. */
  resolveWorkspaceCwd(rawCwd?: string): string {
    const settings = this.options.store.readSettings();
    const trimmed = rawCwd?.trim();
    if (!trimmed) return settings.defaultCwd || this.options.defaultCwd;

    const registered = this.listWorkspaces([]);
    const looksLikePath =
      trimmed.startsWith('/') ||
      trimmed.startsWith('~') ||
      /^[A-Za-z]:[/\\]/.test(trimmed) ||
      trimmed.includes('/') ||
      trimmed.includes('\\');

    if (looksLikePath) {
      const norm = normalizeProjectCwd(trimmed);
      const exact = registered.find((ws) => normalizeProjectCwd(ws.path) === norm);
      return exact ? exact.path : trimmed;
    }

    const lower = trimmed.toLowerCase();
    const byId = registered.find((ws) => ws.id.toLowerCase() === lower);
    if (byId) return byId.path;
    const byTitle = registered.filter((ws) => ws.title?.trim().toLowerCase() === lower);
    if (byTitle.length === 1) return byTitle[0]!.path;
    const byBase = registered.filter((ws) => basename(normalizeProjectCwd(ws.path)).toLowerCase() === lower);
    if (byBase.length === 1) return byBase[0]!.path;

    return trimmed;
  }

  private isInternalSessionId(sessionId: string): boolean {
    return (
      sessionId === this.masterSessionId ||
      isTriageSessionId(sessionId) ||
      isDistillSessionId(sessionId) ||
      sessionId.startsWith('autopilot-consolidate-')
    );
  }

  private isNonPrimaryOrigin(origin?: string): boolean {
    return origin === 'subagent' || origin === 'side';
  }

  private getOptionalModelController(): DshContext['modelController'] {
    const { ctx } = this.options;
    const fromGet = ctx.get?.('modelController') as DshContext['modelController'];
    if (fromGet !== undefined) return fromGet;
    try {
      return ctx.modelController;
    } catch {
      return undefined;
    }
  }

  private getOptionalSessionTitle(): DshContext['sessionTitle'] {
    const { ctx } = this.options;
    const fromGet = ctx.get?.('sessionTitle') as DshContext['sessionTitle'];
    if (fromGet !== undefined) return fromGet;
    try {
      return ctx.sessionTitle;
    } catch {
      return undefined;
    }
  }

  private resolveWorkspacePathById(workspaceId?: string): string | undefined {
    if (!workspaceId?.trim()) return undefined;
    const raw = this.options.ctx.workspaceRegistry.list?.() ?? [];
    const matched = raw.find((ws) => ws.id === workspaceId);
    return matched?.path?.trim() || undefined;
  }

  private extractAgentMeta(agent: DshAgent): { title?: string; cwd?: string } {
    let serviceTitle: string | undefined;
    try {
      serviceTitle = this.getOptionalSessionTitle()?.get(agent.session)?.title?.trim() || undefined;
    } catch {
      serviceTitle = undefined;
    }
    const title =
      serviceTitle ||
      agent.displayTitle?.trim() ||
      agent.title?.trim() ||
      agent.session?.title?.trim() ||
      undefined;
    const cwd =
      agent.session?.header?.cwd?.trim() ||
      agent.cwd?.trim() ||
      agent.session?.cwd?.trim() ||
      this.resolveWorkspacePathById(agent.workspaceId ?? agent.session?.workspaceId);
    return {
      ...(title ? { title } : {}),
      ...(cwd ? { cwd } : {}),
    };
  }

  /** Synchronous list of live DSH sessions not managed by dsh-autopilot (for dashboard & Focus Slot). */
  listUnmanagedSessions(): UnmanagedSessionSummary[] {
    const liveAgents = this.options.ctx.agents.list?.() ?? [];
    if (!liveAgents.length) return [];
    const managedSessionIds = new Set(this.options.store.listTasks().map((t) => t.sessionId));
    const out: UnmanagedSessionSummary[] = [];
    for (const agent of liveAgents) {
      if (!agent?.id || this.isInternalSessionId(agent.id) || managedSessionIds.has(agent.id)) continue;
      if (this.isNonPrimaryOrigin(agent.session?.header?.origin)) continue;
      const meta = this.extractAgentMeta(agent);
      out.push({
        sessionId: agent.id,
        ...(meta.title ? { title: meta.title } : {}),
        ...(meta.cwd ? { cwd: meta.cwd } : {}),
        status: agent.status ?? 'idle',
        managed: false,
      });
    }
    return out.sort((a, b) => a.sessionId.localeCompare(b.sessionId));
  }

  /** Async list of unmanaged DSH sessions, merging live agents with optional controller/persistence/schedule catalogs. */
  async listAllUnmanagedSessions(): Promise<UnmanagedSessionSummary[]> {
    const managedSessionIds = new Set(this.options.store.listTasks().map((t) => t.sessionId));
    const byId = new Map<string, UnmanagedSessionSummary>();
    for (const live of this.listUnmanagedSessions()) {
      byId.set(live.sessionId, live);
    }

    const mergeEntry = (entry: DshSessionListEntry) => {
      if (this.isNonPrimaryOrigin(entry.origin)) return;
      const id = (entry.sessionId ?? entry.id ?? '').trim();
      if (!id || this.isInternalSessionId(id) || managedSessionIds.has(id)) return;
      const existing = byId.get(id);
      const projectedTitle =
        typeof entry.projections?.values?.title === 'string' ? entry.projections.values.title.trim() : '';
      const title = projectedTitle || entry.displayTitle?.trim() || entry.title?.trim() || existing?.title;
      const cwd = entry.cwd?.trim() || this.resolveWorkspacePathById(entry.workspaceId) || existing?.cwd;
      const status = existing?.status ?? (entry.running ? 'running' : entry.status || 'idle');
      byId.set(id, {
        sessionId: id,
        ...(title ? { title } : {}),
        ...(cwd ? { cwd } : {}),
        status,
        managed: false,
      });
    };

    try {
      const listed = await this.options.ctx.sessionController.list?.({}, new AbortController().signal);
      const listItems = Array.isArray(listed)
        ? listed
        : listed && typeof listed === 'object' && 'items' in listed && Array.isArray(listed.items)
          ? listed.items
          : [];
      for (const item of listItems) mergeEntry(item);
    } catch {
      // Optional runtime listing hook; ignore unsupported failures.
    }

    try {
      const persistence = this.getOptionalSessionPersistence();
      const persisted = await persistence?.list?.();
      if (Array.isArray(persisted)) {
        for (const raw of persisted) {
          if (!raw || typeof raw !== 'object') continue;
          const snap = raw as DshSessionListEntry & DshSessionPersistenceSnapshot;
          if (snap.header && typeof snap.header === 'object') {
            mergeEntry({
              sessionId: snap.header.id ?? snap.sessionId ?? snap.id,
              cwd: snap.header.cwd ?? snap.cwd,
              origin: snap.header.origin ?? snap.origin,
              title: snap.title,
              displayTitle: snap.displayTitle,
              workspaceId: snap.workspaceId,
              status: snap.status,
              running: snap.running,
              projections: snap.projections,
            });
          } else {
            mergeEntry(snap);
          }
        }
      }
    } catch {
      // Optional persistence listing hook; ignore unsupported failures.
    }

    try {
      const svc = this.getOptionalScheduleService();
      if (svc) {
        for (const sched of await svc.catalog()) {
          const sid = sched.target.kind === 'session' ? sched.target.sessionId : sched.lastDelivery?.targetSessionId;
          if (sid && !byId.has(sid) && !this.isInternalSessionId(sid) && !managedSessionIds.has(sid)) {
            const cwd = sched.target.kind !== 'session' ? sched.target.create?.cwd : undefined;
            byId.set(sid, {
              sessionId: sid,
              title: sched.title,
              ...(cwd ? { cwd } : {}),
              status: sched.executionActive ? 'running' : 'idle',
              managed: false,
            });
          }
        }
      }
    } catch {
      // Ignore optional schedule service failures during session discovery.
    }

    return [...byId.values()].sort((a, b) => a.sessionId.localeCompare(b.sessionId));
  }

  compileMasterContext(triggerSignals?: string[]): CompiledMasterContext {
    return this.contextSync.compileLiveMasterContext(triggerSignals);
  }

  syncMasterContext(options?: {
    sinceHash?: string;
    forceFull?: boolean;
    triggerSignals?: string[];
    countAsUserTurn?: boolean;
  }): MasterContextSyncResult {
    const master = this.options.ctx.agents.get(this.masterSessionId);
    return this.contextSync.buildTailUpdate({
      events: master?.session.snapshotEvents(),
      sinceHash: options?.sinceHash,
      forceFull: options?.forceFull,
      triggerSignals: options?.triggerSignals,
      countAsUserTurn: options?.countAsUserTurn,
    });
  }

  getMasterTelemetry(): MasterTelemetrySnapshot {
    const master = this.options.ctx.agents.get(this.masterSessionId);
    if (master) {
      this.telemetry.ingestSessionEvents(master.session.snapshotEvents());
    }
    return this.telemetry.snapshot();
  }

  /** Fast O(1) summary read for `/snapshot` — avoids copying long Master session event arrays on every poll. */
  getMasterTelemetrySummary(): MasterTelemetrySummary {
    return this.telemetry.summary();
  }

  listTaskViews(filter?: { status?: TaskStatus | 'open' }): TaskView[] {
    const nowMs = this.options.now().getTime();
    return this.options.store.listTasks(filter).map((task) => {
      const live = this.options.ctx.agents.get(task.sessionId);
      return projectTaskView(task, live?.status === 'running', nowMs);
    });
  }

  getTaskView(taskId: string): TaskView | undefined {
    const task = this.options.store.getTask(taskId);
    if (!task) return undefined;
    const live = this.options.ctx.agents.get(task.sessionId);
    return projectTaskView(task, live?.status === 'running', this.options.now().getTime());
  }

  /** Projects live `tasks.json` + running state into the workspace `board.md` YAML header, creating the board on first use. */
  syncWorkspaceBoard(cwd: string): boolean {
    if (!cwd.trim()) throw new Error('Workspace directory required');
    const norm = normalizeProjectCwd(cwd);
    const matched = this.listTaskViews({ status: 'open' }).filter((t) => normalizeProjectCwd(t.cwd) === norm);
    return this.options.memory.ensureWorkspaceBoard(norm, matched);
  }

  /** Writes Agent narrative sections to `board.md` while injecting the authoritative YAML header from `tasks.json`. */
  writeWorkspaceBoardNarrative(cwd: string, narrativeBody: string): string {
    const norm = normalizeProjectCwd(cwd);
    const matched = this.listTaskViews({ status: 'open' }).filter((t) => normalizeProjectCwd(t.cwd) === norm);
    return this.options.memory.writeWorkspaceBoardNarrative(norm, narrativeBody, matched);
  }

  private getOptionalSessionPersistence(): DshContext['sessionPersistence'] {
    const { ctx } = this.options;
    const fromGet = ctx.get?.('sessionPersistence') as DshContext['sessionPersistence'] | undefined;
    if (fromGet !== undefined) return fromGet;
    try {
      return ctx.sessionPersistence;
    } catch {
      // Cordis 4 throws when accessing un-injected service properties directly on ctx.
      return undefined;
    }
  }

  async getBootstrapStatus(): Promise<BootstrapStatus> {
    const { ctx } = this.options;
    const persistence = this.getOptionalSessionPersistence();
    const masterReady = Boolean(ctx.agents.get(this.masterSessionId) || await persistence?.stat?.(this.masterSessionId));
    const pendingTargets = new Set(this.options.memory.listProposals('pending').map((p) => p.suggestedTarget));
    const workspaces = this.listWorkspaceProfileStatuses().map((ws) => {
      const scaffold = this.options.memory.dual.getWorkspaceScaffoldStatus(ws.wsKey);
      return {
        cwd: ws.path,
        ...(ws.title ? { title: ws.title } : {}),
        wsKey: ws.wsKey,
        profileRelPath: ws.profileRelPath,
        boardReady: scaffold.boardReady,
        scratchpadReady: scaffold.scratchpadReady,
        rulesReady: scaffold.rulesReady,
        rulesFilled: scaffold.rulesFilled,
        profileFileReady: scaffold.profileFileReady,
        profileReady: scaffold.profileFilled,
        pendingProfileProposal: pendingTargets.has(ws.profileRelPath),
      };
    });
    return { masterReady, workspaces };
  }

  async runBootstrap(options: { generateMissingProfiles: boolean; ensureMaster: boolean }): Promise<BootstrapStatus> {
    const openTasks = this.listTaskViews({ status: 'open' });
    const profileStatuses = this.listWorkspaceProfileStatuses();
    this.options.memory.ensureWorkspaceScaffold(
      profileStatuses.map((ws) => {
        const norm = normalizeProjectCwd(ws.path);
        return {
          cwd: norm,
          openTasks: openTasks.filter((t) => normalizeProjectCwd(t.cwd) === norm),
        };
      }),
    );
    if (options.generateMissingProfiles) {
      const pendingTargets = new Set(this.options.memory.listProposals('pending').map((p) => p.suggestedTarget));
      const allOpen = this.options.store.listTasks({ status: 'open' });
      for (const ws of profileStatuses) {
        if (ws.hasProfile) continue;
        const proposed = pendingTargets.has(ws.profileRelPath);
        const running = allOpen.some(
          (t) => normalizeProjectCwd(t.cwd) === normalizeProjectCwd(ws.path) && t.description?.includes(ws.profileRelPath),
        );
        if (!proposed && !running) await this.requestWorkspaceProfileProposal(ws.path);
      }
    }
    const status = await this.getBootstrapStatus();
    if (options.ensureMaster && !status.masterReady) {
      await this.ensureMaster();
      status.masterReady = true;
    }
    return status;
  }

  private workerPrompt(task: Task): string {
    const settings = this.options.store.readSettings();
    const enabledSkills = resolveEffectiveSkills({ ...settings, enabledSkills: [...settings.enabledSkills ?? [], ...task.skills ?? []] });
    const memory = this.options.memory.buildContextMemoryBlock('worker', task.cwd);
    return buildWorkerPrompt({ ...task, skills: enabledSkills }, memory, renderBundledSkillsBlock({ ...settings, enabledSkills }));
  }

  contextPreview(role: 'master' | 'worker', cwd?: string) {
    const sections = [];
    if (role === 'master') {
      const events = this.options.ctx.agents.get(this.masterSessionId)?.session.snapshotEvents();
      sections.push({ title: '总管冻结前缀', content: this.contextSync.getFrozenSystemPrompt(events).text },
        { title: '总管实时面板', content: this.contextSync.prepareTailUpdate({ events, forceFull: true }).result.text });
    } else {
      const path = normalizeProjectCwd(cwd || this.defaultCwd);
      const tasks = this.options.store.listTasks().filter(t => normalizeProjectCwd(t.cwd) === path);
      for (const task of tasks) sections.push({ title: task.title, content: this.workerPrompt(task) });
      if (!tasks.length) {
        const task: Task = { id: 'preview', title: '工作区预览', sessionId: 'preview', cwd: path, status: 'active', summary: '工作区预览',
          createdAt: this.options.now().toISOString(), updatedAt: this.options.now().toISOString() };
        sections.push({ title: '新任务预览', content: this.workerPrompt(task) });
      }
    }
    const estimatedTokens = sections.reduce((n, section) => n + Math.ceil(Buffer.byteLength(section.content) / 4), 0);
    return { role, sections, estimatedTokens };
  }

  listWorkspaceProfileStatuses(): WorkspaceProfileStatus[] {
    return this.listWorkspaces([]).map((ws) => {
      const wsKey = projectKeyForCwd(ws.path);
      const st = this.options.memory.dual.getWorkspaceProfileStatus(wsKey);
      return {
        id: ws.id,
        path: ws.path,
        ...(ws.title ? { title: ws.title } : {}),
        wsKey,
        profileRelPath: st.relPath,
        hasProfile: st.hasProfile,
        hasTemplate: st.hasTemplate,
        ...(st.updatedAt ? { updatedAt: st.updatedAt } : {}),
      };
    });
  }

  /** Spawns a lightweight worker task to inspect a workspace repo and stage a `profile.md` proposal card in `inbox/pending/`. */
  async requestWorkspaceProfileProposal(
    cwd: string,
    options?: { title?: string; model?: ModelSelectionSpec },
  ): Promise<{ task: TaskView; profileRelPath: string }> {
    const norm = normalizeProjectCwd(cwd);
    const wsKey = projectKeyForCwd(norm);
    const matchedWs = this.listWorkspaces([]).find((w) => normalizeProjectCwd(w.path) === norm);
    const label = options?.title?.trim() || matchedWs?.title || norm.split('/').filter(Boolean).pop() || wsKey;
    const profileRelPath = `long_term/workspaces/${wsKey}/profile.md`;
    const prompt = buildWorkspaceProfileProposalPrompt(norm, wsKey, label);
    const settings = this.options.store.readSettings();
    const model =
      options?.model ??
      settings.memoryModel ??
      this.options.memoryModel ??
      settings.triageModel ??
      this.options.triageModel ??
      settings.workerDefaultModel;
    const task = await this.createTask({
      title: `生成项目画像：${label}`,
      prompt,
      description: `只读分析工作区文档并提议写入 \`${profileRelPath}\`（≤300 tokens），待用户在记忆中心审批入库。`,
      cwd: norm,
      ...(model ? { model } : {}),
      startMode: 'running',
    });
    return { task, profileRelPath };
  }

  /**
   * Batches transcripts into ephemeral DSH-native sessions using the user's chosen `memoryModel`
   * (zero external API keys required; writes proposals strictly into `inbox/pending/`).
   */
  async runEphemeralDistill(
    sources: Array<{ sessionId: string; title: string; cwd?: string; turns: TranscriptTurn[] }>,
    options?: { model?: ModelSelectionSpec },
  ): Promise<{ sessionId: string; sessionIds: string[]; sessionsChecked: number; model?: ModelSelectionSpec }> {
    const model = this.memoryModel(options?.model);
    const sessionIds: string[] = [];
    let sessionsChecked = 0;
    try {
      for (const source of sources) {
        if (!source.turns.length) continue;
        sessionIds.push(...await this.launchJournalBatches(source, model));
        sessionsChecked++;
      }
    } catch (error) {
      await this.cancelDistillSessions(sessionIds);
      throw error;
    }
    if (!sessionIds.length) throw new Error('No session turns to distill');
    return { sessionIds, sessionId: sessionIds[0]!, sessionsChecked, model };
  }

  private memoryModel(override?: ModelSelectionSpec) {
    const settings = this.options.store.readSettings();
    return override ?? settings.memoryModel ?? this.options.memoryModel ?? settings.triageModel ??
      this.options.triageModel ?? settings.workerDefaultModel;
  }

  private async cancelDistillSessions(sessionIds: string[]) {
    for (const id of sessionIds) {
      this.finishDistill(id, false);
      await this.cleanupTriageSession(id);
    }
  }

  private async launchJournalBatches(
    source: { sessionId: string; title: string; turns: TranscriptTurn[] }, model?: ModelSelectionSpec,
    receipts?: { completed: number[]; record(index: number, count: number): void; release(): void },
  ): Promise<string[]> {
    const heading = `### ${source.title} (session=${source.sessionId})`;
    const body = source.turns.map(turn => `[${turn.role}] ${turn.text}`).join('\n');
    const count = Math.ceil(body.length / DISTILL_TRANSCRIPT_MAX_CHARS);
    const completed = new Set(receipts?.completed);
    let remaining = count - completed.size;
    const sessions: string[] = [];
    try {
      for (let offset = 0; offset < body.length; offset += DISTILL_TRANSCRIPT_MAX_CHARS) {
        const index = offset / DISTILL_TRANSCRIPT_MAX_CHARS;
        if (completed.has(index)) continue;
        const complete = (success: boolean) => {
          if (success) receipts?.record(index, count);
          if (--remaining === 0) receipts?.release();
        };
        const block = heading + '\n' + body.slice(offset, offset + DISTILL_TRANSCRIPT_MAX_CHARS);
        sessions.push(await this.launchDistillSession([block], model, undefined, complete));
      }
    } catch (error) {
      await this.cancelDistillSessions(sessions);
      throw error;
    }
    return sessions;
  }

  async consolidateMemories() {
    const memory = this.options.memory;
    const blocks = memory.listMarkdownIndex().filter(file => file.track === 'long_term').map(file => {
      const markdown = memory.readMarkdownFile(file.relPath);
      if (!markdown) throw new Error(`File disappeared: ${file.relPath}`);
      return `### ${file.relPath}\n${markdown.content}`;
    });
    const model = this.memoryModel();
    return { sessionId: await this.launchDistillSession(blocks, model, '请整理下列长期记忆中重复或分散的片段。对每个改进建议调用 autopilot_memory_propose，使用 replace_section，填写已有目标章节和证据。没有可整理内容时回复 NO_PROPOSALS。') };
  }

  private async launchDistillSession(blocks: string[], model?: ModelSelectionSpec, instruction?: string,
    onComplete?: (success: boolean) => void): Promise<string> {
    const sessionId = `${DISTILL_SESSION_PREFIX}${randomUUID().slice(0, 8)}`;
    this.activeDistillSessions.set(sessionId, instruction ? 'consolidate' : 'distill');
    if (onComplete) this.distillCompletions.set(sessionId, onComplete);
    const prompt = [
      instruction ?? `请从以下 ${blocks.length} 个会话的近期记录中提炼值得长期沉淀的偏好、规范或经验，并通过 \`autopilot_memory_propose\` 写入候选区待用户审阅（若无值得沉淀内容请回复 \`NO_PROPOSALS\`）：`,
      '',
      blocks.join('\n\n'),
    ].join('\n');

    try {
      await this.ensureSession(
        sessionId,
        this.options.masterCwd,
        instruction ? '长期记忆整理' : '旁路记忆提炼 (Distill)',
        { ephemeral: true },
      );
      if (this.options.ctx.workspaceRegistry.unpinSession) {
        try {
          await this.options.ctx.workspaceRegistry.unpinSession(sessionId);
        } catch {
          // Ignore if runtime does not support unpinning.
        }
      }
      if (model) {
        await this.applyModelSelection(sessionId, model);
      }
      await this.sendToSession(sessionId, prompt, 'queue');
      return sessionId;
    } catch (error) {
      this.finishDistill(sessionId, false);
      await this.cleanupTriageSession(sessionId);
      throw error;
    }
  }

  private finishDistill(sessionId: string, success: boolean): void {
    this.activeDistillSessions.delete(sessionId);
    const done = this.distillCompletions.get(sessionId);
    this.distillCompletions.delete(sessionId);
    done?.(success);
  }

  private journalAgent(agent: DshAgent): void {
    const master = agent.id === this.masterSessionId;
    const task = master ? undefined : this.options.store.getTaskBySession(agent.id);
    if (!master && !task) return;
    const turns = agent.session.snapshotEvents().flatMap(event => {
      const id = event.data?.message?.id ?? event.data?.id ?? event.seq;
      return extractTurns([event]).map(turn => ({ ...turn, ...(id === undefined ? {} : { sourceId: turn.role + ':' + id }) }));
    });
    const end = turns.findLastIndex(turn => turn.role === 'assistant');
    this.options.memory.dual.appendSessionTurnsDelta({
      sessionId: agent.id, title: task?.title ?? '总管对话', cwd: task?.cwd,
    }, turns.slice(0, end + 1), this.options.now().toISOString());
  }

  async distillPending(modelOverride?: ModelSelectionSpec, onlySession?: string) {
    const { memory, ctx } = this.options;
    if (!onlySession) {
      for (const agent of ctx.agents.list?.() ?? []) {
        if (agent.status !== 'running') this.journalAgent(agent);
      }
    }
    const dir = memory.dual.runtimeDir;
    const sessionIds: string[] = [];
    let candidatesAdded = 0;
    let sessionsChecked = 0;
    const model = this.memoryModel(modelOverride);
    for (const source of pendingJournals(dir, onlySession)) {
      if (this.claimedJournals.has(source.sessionId)) continue;
      this.claimedJournals.add(source.sessionId);
      const finish = (success: boolean) => {
        this.claimedJournals.delete(source.sessionId);
        if (success) commitDistillCursor(dir, source.sessionId, source.lastEventId);
      };
      try {
        if (memory.hasExternalDistiller() && !source.completed.length) {
          const result = await memory.distillTranscript(source.sessionId, source.title, source.turns,
            { cwd: source.cwd, isMaster: source.sessionId === this.masterSessionId });
          candidatesAdded += result.candidatesAdded;
          finish(true);
        } else {
          sessionIds.push(...await this.launchJournalBatches(source, model, {
            completed: source.completed,
            record: (index, count) => commitDistillCursor(dir, source.sessionId, source.lastEventId, { index, count }),
            release: () => this.claimedJournals.delete(source.sessionId),
          }));
        }
        sessionsChecked++;
      } catch (error) {
        finish(false);
        await this.cancelDistillSessions(sessionIds);
        throw error;
      }
    }
    if (candidatesAdded) this.notifyExternalChange('memory-candidate');
    const mode = sessionsChecked === 0 ? 'nothing-to-distill' : sessionIds.length ? 'ephemeral-session' : 'external-distiller';
    return { sessionsChecked, candidatesAdded, mode, sessionId: sessionIds[0], sessionIds, model };
  }

  /* --------------------------- Master & Models ---------------------------- */

  async ensureMaster(): Promise<DshAgent> {
    const settings = this.options.store.readSettings();
    const agent = await this.ensureSession(this.masterSessionId, this.options.masterCwd, this.options.masterTitle);
    if (this.options.ctx.workspaceRegistry.unpinSession) {
      try {
        await this.options.ctx.workspaceRegistry.unpinSession(this.masterSessionId);
      } catch {
        // Ignore if session was not pinned or runtime does not support unpinning.
      }
    }
    if (settings.masterModel) {
      await this.applyModelSelection(this.masterSessionId, settings.masterModel);
    }
    return agent;
  }

  async applyMasterModel(model?: ModelSelectionSpec): Promise<void> {
    if (!model) return;
    await this.ensureMaster();
    await this.applyModelSelection(this.masterSessionId, model);
    this.notifyExternalChange('master-model');
  }

  async resolveModelSpec(input: string | ModelSelectionSpec): Promise<ModelSelectionSpec | undefined> {
    if (typeof input === 'object') {
      if (!input.provider?.trim() || !input.model?.trim()) return undefined;
      return {
        provider: input.provider.trim(),
        model: input.model.trim(),
        ...(input.reasoningEffort?.trim() ? { reasoningEffort: input.reasoningEffort.trim() } : {}),
      };
    }
    const raw = input.trim();
    if (!raw) return undefined;
    if (raw.includes('/')) {
      const idx = raw.indexOf('/');
      const provider = raw.slice(0, idx).trim();
      const model = raw.slice(idx + 1).trim();
      if (provider && model) return { provider, model };
    }
    const modelController = this.getOptionalModelController();
    const fetchCatalog = modelController?.catalog
      ? () => modelController.catalog()
      : this.options.ctx.sessionController.modelCatalog
        ? () => this.options.ctx.sessionController.modelCatalog!()
        : undefined;
    if (fetchCatalog) {
      try {
        const catalog = (await fetchCatalog()) as {
          default?: { provider?: string };
          groups?: Array<{ id?: string; models?: Array<{ id?: string; name?: string }> }>;
        };
        for (const group of catalog?.groups ?? []) {
          const matched = group.models?.find((m) => m.id === raw || m.name === raw);
          if (matched?.id && group.id) {
            return { provider: group.id, model: matched.id };
          }
        }
        if (catalog?.default?.provider) {
          return { provider: catalog.default.provider, model: raw };
        }
      } catch {
        // Fall back to configured default provider below.
      }
    }
    const settings = this.options.store.readSettings();
    const fallbackProvider = settings.workerDefaultModel?.provider ?? settings.masterModel?.provider;
    if (!fallbackProvider) return undefined;
    return { provider: fallbackProvider, model: raw };
  }

  async applyModelSelection(sessionId: string, model?: ModelSelectionSpec): Promise<void> {
    if (!model?.provider || !model?.model) return;
    const { ctx } = this.options;
    const spec: ModelSelectionSpec = {
      provider: model.provider,
      model: model.model,
      ...(model.reasoningEffort ? { reasoningEffort: model.reasoningEffort } : {}),
    };
    if (ctx.sessionController.selectModel) {
      await ctx.sessionController.selectModel({ sessionId, ...spec });
      return;
    }
    const agent = ctx.agents.get(sessionId);
    if (!agent?.model) throw new Error(`Model selection unavailable for session ${sessionId}`);
    agent.model.select(spec);
  }

  isTriageEnabled(): boolean {
    if (this.options.triageEnabled === false) return false;
    return this.options.store.readSettings().triageEnabled !== false;
  }

  recordTriageVerdict(sessionId: string, verdict: TriageVerdict): TriageVerdict {
    const run = this.triage.recordVerdict(sessionId, verdict);
    return run.verdict!;
  }

  async drainInbox(): Promise<number> {
    if (this.isTriageEnabled()) {
      const batch = this.options.inbox.claimPending();
      if (batch.length) await this.dispatchTriageBatch(batch);
      return batch.length;
    }
    const drained = await this.options.inbox.drain(async (batch) => {
      const prompt = formatInboxBatch(batch, this.options.now().toISOString());
      await this.sendToMaster(prompt, 'steer', { isUserMessage: false });
    });
    return drained.length;
  }

  private async dispatchTriageBatch(batch: InboxEvent[]): Promise<void> {
    const nowIso = this.options.now().toISOString();
    const run = this.triage.createRun(batch, nowIso);
    try {
      const settings = this.options.store.readSettings();
      const triageModel = settings.triageModel ?? this.options.triageModel ?? settings.workerDefaultModel;
      await this.ensureSession(run.sessionId, this.options.masterCwd, '后台巡检分诊 (Triage)', { ephemeral: true });
      if (this.options.ctx.workspaceRegistry.unpinSession) {
        try {
          await this.options.ctx.workspaceRegistry.unpinSession(run.sessionId);
        } catch {
          // Ignore if session was not pinned or runtime does not support unpinning.
        }
      }
      if (triageModel) {
        await this.applyModelSelection(run.sessionId, triageModel);
      }
      this.triage.markDispatched(run.sessionId);
      await this.sendToSession(run.sessionId, formatInboxBatch(batch, nowIso), 'queue');
    } catch (error) {
      await this.finishTriage(run.sessionId, undefined, formatErrorMessage(error));
    }
  }

  private async finishTriage(sessionId: string, assistantText?: string, errorMessage?: string): Promise<void> {
    const settled = this.triage.settleRun(sessionId, assistantText);
    if (!settled) return;
    const { run, finalVerdict } = settled;
    try {
      if (!run.verdict && !assistantText?.trim()) errorMessage ??= '分诊会话未返回裁决';
      this.telemetry.recordTriageOutcome(errorMessage ? 'ERROR' : finalVerdict.verdict);
      this.telemetry.persist();
      const nowIso = this.options.now().toISOString();
      if (errorMessage) {
        await this.sendToMaster(formatInboxBatch(run.batch, nowIso), 'steer', {
          isUserMessage: false,
          triggerSignals: [`triage-error-fallback: ${errorMessage}`],
        });
      } else if (finalVerdict.verdict === 'ESCALATE') {
        await this.sendToMaster(formatTriageEscalation(finalVerdict, run.batch, nowIso), 'steer', {
          isUserMessage: false,
          ...(finalVerdict.summary ? { triggerSignals: [finalVerdict.summary] } : {}),
        });
      }
      this.options.inbox.acknowledge(run.batch);
    } finally {
      this.options.inbox.release(run.batch);
      await this.cleanupTriageSession(sessionId);
    }
  }

  async cleanupSession(sessionId: string): Promise<void> {
    await this.cleanupTriageSession(sessionId);
  }

  private async cleanupTriageSession(sessionId: string): Promise<void> {
    this.releaseAgent(sessionId);
    const { workspaceRegistry, sessionController: sc } = this.options.ctx;
    try {
      if (workspaceRegistry.archiveSession) {
        await workspaceRegistry.archiveSession(sessionId, { stopActivity: true });
      } else if (sc.delete) {
        await sc.delete({ sessionId });
      } else if (sc.archive) {
        await sc.archive({ sessionId });
      } else if (sc.dispose) {
        await sc.dispose({ sessionId });
      }
    } catch (error) {
      this.options.ctx.logger?.warn?.(`[dsh-autopilot] failed to clean up session ${sessionId}:`, error);
    }
  }

  /* ---------------------------- Task Lifecycle ---------------------------- */

  async createTask(input: CreateTaskInput): Promise<TaskView> {
    const nowIso = this.options.now().toISOString();
    const settings = this.options.store.readSettings();
    const id = randomUUID().slice(0, 8);
    const sessionId = `autopilot-task-${id}`;
    const cwd = this.resolveWorkspaceCwd(input.cwd);
    const model = input.model ?? settings.workerDefaultModel;
    const skills = input.skills ?? settings.enabledSkills;
    const startTriage = input.startMode === 'triage';
    const startLater = input.startMode === 'later';
    const description = input.description?.trim() || undefined;
    const summaryText = startTriage
      ? description || input.prompt.trim() || '待补充细节后执行'
      : startLater
        ? description || input.prompt.trim() || '已排期等待执行'
        : '已派发，等待执行';

    const task: Task = {
      id,
      title: input.title.trim(),
      sessionId,
      cwd,
      status: startTriage ? 'triage' : startLater ? 'paused' : 'active',
      ...(description ? { description } : {}),
      ...(input.deadline ? { deadline: input.deadline } : {}),
      ...(input.nextNudgeAt ? { nextNudgeAt: input.nextNudgeAt } : {}),
      ...(startLater && input.nextNudgeAt ? { snoozedUntil: input.nextNudgeAt } : {}),
      ...(input.snoozeAction ? { snoozeAction: input.snoozeAction } : {}),
      ...(input.schedule ? { schedule: input.schedule } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(model ? { model } : {}),
      ...(skills?.length ? { skills } : {}),
      summary: summaryText,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const saved = this.options.store.saveTask(task);
    this.syncWorkspaceBoard(saved.cwd);
    if (startTriage || startLater) {
      this.notifyExternalChange('task-created');
      return projectTaskView(saved, false, this.options.now().getTime());
    }

    try {
      await this.ensureSession(sessionId, cwd, saved.title);
      if (saved.model) {
        await this.applyModelSelection(sessionId, saved.model);
      }
      this.structuredReportedSessions.delete(sessionId);
      this.erroredInCurrentRun.delete(sessionId);
      await this.sendToSession(sessionId, input.prompt, 'queue');
    } catch (error) {
      this.deleteTask(saved.id);
      throw error;
    }

    this.notifyExternalChange('task-created');
    return this.getTaskView(saved.id)!;
  }

  async createScheduledTask(
    input: CreateTaskInput & {
      scheduleTiming?: Record<string, unknown>;
      scheduleService?: DshScheduleService;
    },
  ): Promise<TaskView> {
    const { scheduleTiming, scheduleService: svcOverride, ...taskInput } = input;
    if (!scheduleTiming) {
      return this.createTask(taskInput);
    }

    const scheduleService = this.getOptionalScheduleService(svcOverride);
    if (!scheduleService) {
      const err = new Error('schedule-service-unavailable') as Error & { status?: number };
      err.status = 501;
      throw err;
    }

    const originalStartMode = taskInput.startMode ?? 'later';
    const baseBinding: TaskScheduleBinding = taskInput.schedule ?? { mode: 'recurring' };
    let task = await this.createTask({
      ...taskInput,
      schedule: baseBinding,
      startMode: originalStartMode === 'running' ? 'later' : originalStartMode,
    });

    let createdId: string | undefined;
    let sessionEnsured = false;
    try {
      await this.ensureTaskSession(task.id);
      sessionEnsured = true;
      const entry = await scheduleService.remoteCreate({
        title: task.title,
        prompt: taskInput.prompt,
        timing: scheduleTiming,
        target: { kind: 'session', sessionId: task.sessionId },
      });
      createdId = entry.id;
      const summary = baseBinding.summary || formatScheduleRule(entry);
      const mode: 'once' | 'recurring' = isOneShotSchedule(entry) ? 'once' : baseBinding.mode;
      task = await this.updateTaskFields(task.id, {
        schedule: {
          ...baseBinding,
          mode,
          summary,
          scheduleId: entry.id,
          nextRunAt: entry.status === 'active' ? entry.scheduledAt : undefined,
          paused: Boolean(baseBinding.paused || entry.status !== 'active'),
        },
      });
      if (baseBinding.paused) {
        const res = await scheduleService.remoteEdit({ id: entry.id, action: 'update', patch: { active: false } });
        if (res && typeof res === 'object' && 'code' in res) {
          const err = new Error(String((res as { code: unknown }).code)) as Error & { status?: number };
          err.status = String((res as { code: unknown }).code) === 'schedule_not_found' ? 404 : 409;
          throw err;
        }
      }
      if (originalStartMode === 'running') {
        task = await this.sendToTask(task.id, taskInput.prompt);
      }
      this.notifyExternalChange('schedule-created');
      return task;
    } catch (error) {
      this.deleteTask(task.id);
      if (createdId) {
        try {
          await scheduleService.remoteEdit({ id: createdId, action: 'delete' });
        } catch (cleanupError) {
          this.options.ctx.logger?.warn?.(
            `[dsh-autopilot] rollback failed to delete schedule "${createdId}":`,
            cleanupError,
          );
        }
      }
      if (sessionEnsured) {
        try {
          await this.cleanupSession(task.sessionId);
        } catch (cleanupError) {
          this.options.ctx.logger?.warn?.(
            `[dsh-autopilot] rollback failed to clean up session "${task.sessionId}":`,
            cleanupError,
          );
        }
      }
      throw error;
    }
  }

  /** Adopts an unbound DSH native schedule into a tracked Kanban task without duplicating the schedule. */
  async adoptNativeSchedule(scheduleId: string, svcOverride?: DshScheduleService): Promise<TaskView> {
    const scheduleService = this.getOptionalScheduleService(svcOverride);
    if (!scheduleService) {
      const err = new Error('schedule-service-unavailable') as Error & { status?: number };
      err.status = 501;
      throw err;
    }

    const catalog = await scheduleService.catalog();
    const entry = catalog.find((item) => item.id === scheduleId);
    if (!entry) {
      const err = new Error(`Schedule not found: ${scheduleId}`) as Error & { status?: number };
      err.status = 404;
      throw err;
    }

    const existingBound = this.options.store.listTasks().find((t) => t.schedule?.scheduleId === scheduleId);
    if (existingBound) {
      return this.getTaskView(existingBound.id)!;
    }

    const nowIso = this.options.now().toISOString();
    const settings = this.options.store.readSettings();
    const mode: 'once' | 'recurring' = isOneShotSchedule(entry) ? 'once' : 'recurring';
    const summaryRule = formatScheduleRule(entry);
    const scheduleBinding: TaskScheduleBinding = {
      scheduleId: entry.id,
      mode,
      summary: summaryRule,
      ...(entry.status === 'active' ? { nextRunAt: entry.scheduledAt } : {}),
      paused: entry.status !== 'active',
      executionActive: Boolean(entry.executionActive),
    };

    const canReuseSession =
      entry.target.kind === 'session' &&
      entry.target.sessionId !== this.masterSessionId &&
      !this.options.store.getTaskBySession(entry.target.sessionId);

    const targetSessionAgent =
      entry.target.kind === 'session'
        ? this.options.ctx.agents.get(entry.target.sessionId)
        : undefined;
    const targetSessionCwd = targetSessionAgent ? this.extractAgentMeta(targetSessionAgent).cwd : undefined;
    const targetCwd =
      entry.target.kind !== 'session' && entry.target.create?.cwd
        ? entry.target.create.cwd
        : targetSessionCwd || settings.defaultCwd || this.options.defaultCwd;

    if ((canReuseSession && entry.target.kind === 'session') || entry.status === 'ended') {
      const id = randomUUID().slice(0, 8);
      const sessionId =
        entry.target.kind === 'session' && entry.target.sessionId !== this.masterSessionId
          ? entry.target.sessionId
          : entry.lastDelivery?.targetSessionId && entry.lastDelivery.targetSessionId !== this.masterSessionId
            ? entry.lastDelivery.targetSessionId
            : `autopilot-task-${id}`;
      const saved = this.options.store.saveTask({
        id,
        title: entry.title,
        sessionId,
        cwd: targetCwd,
        status: entry.status === 'ended' ? 'done' : entry.executionActive ? 'active' : 'paused',
        description: entry.prompt,
        summary: entry.prompt.replace(/\s+/g, ' ').slice(0, 200) || summaryRule,
        schedule: scheduleBinding,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      const liveAgent = this.options.ctx.agents.get(saved.sessionId);
      if (liveAgent) this.decorate(liveAgent);
      this.syncWorkspaceBoard(saved.cwd);
      this.notifyExternalChange('schedule-adopted');
      return this.getTaskView(saved.id)!;
    }

    // Target is Master or new/new_once: create a dedicated worker session and atomically rebind schedule target.
    const task = await this.createTask({
      title: entry.title,
      prompt: entry.prompt,
      description: entry.prompt,
      cwd: targetCwd,
      schedule: scheduleBinding,
      startMode: 'later',
    });

    let sessionEnsured = false;
    try {
      await this.ensureTaskSession(task.id);
      sessionEnsured = true;
      const editRes = await scheduleService.remoteEdit({
        id: entry.id,
        action: 'update',
        patch: { target: { kind: 'session', sessionId: task.sessionId } },
        ...(entry.updatedAt ? { expectedUpdatedAt: entry.updatedAt } : {}),
      });
      if (editRes && typeof editRes === 'object' && 'code' in editRes) {
        const code = String((editRes as { code: unknown }).code);
        const err = new Error(code) as Error & { status?: number };
        err.status = code === 'schedule_not_found' ? 404 : 409;
        throw err;
      }
      this.notifyExternalChange('schedule-adopted');
      return this.getTaskView(task.id)!;
    } catch (error) {
      this.deleteTask(task.id);
      if (sessionEnsured) {
        try {
          await this.cleanupSession(task.sessionId);
        } catch (cleanupError) {
          this.options.ctx.logger?.warn?.(
            `[dsh-autopilot] adopt rollback failed to clean up session "${task.sessionId}":`,
            cleanupError,
          );
        }
      }
      throw error;
    }
  }

  async ensureTaskSession(taskId: string): Promise<void> {
    const task = this.options.store.getTask(taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);
    await this.ensureSession(task.sessionId, task.cwd, task.title);
    if (task.model) await this.applyModelSelection(task.sessionId, task.model);
  }

  async sendToTask(taskId: string, text: string, mode: DshPromptMode = 'queue'): Promise<TaskView> {
    const task = this.options.store.getTask(taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);
    await this.ensureTaskSession(taskId);
    this.structuredReportedSessions.delete(task.sessionId);
    this.erroredInCurrentRun.delete(task.sessionId);
    this.options.store.updateTask(
      task.id,
      {
        status: 'active',
        attention: false,
        attentionReason: undefined,
        ask: undefined,
        options: undefined,
        lastError: undefined,
        snoozedUntil: undefined,
      },
      this.options.now().toISOString(),
    );
    await this.sendToSession(task.sessionId, text, mode);
    this.syncWorkspaceBoard(task.cwd);
    this.notifyExternalChange('task-sent');
    return this.getTaskView(task.id)!;
  }

  /**
   * Sends a message directly to ANY existing DSH session:
   * - If bound to a Kanban task, delegates to `sendToTask` to keep task/board state in sync.
   * - If unmanaged (not taken over by dsh-autopilot), resolves it via `sessionController.resolveAgent`
   *   and delivers directly via `sendToSession` WITHOUT decorating or adopting it into `tasks.json`.
   */
  async sendToExistingSession(
    sessionId: string,
    text: string,
    mode: DshPromptMode = 'queue',
  ): Promise<
    | { sent: true; managed: true; sessionId: string; mode: DshPromptMode; task: TaskView }
    | { sent: true; managed: false; sessionId: string; mode: DshPromptMode; title?: string; cwd?: string }
  > {
    const cleanId = sessionId.trim();
    if (!cleanId) throw new Error('sessionId must be non-empty');
    if (this.isInternalSessionId(cleanId)) {
      const err = new Error(`Refused to route directly into internal autopilot session: ${cleanId}`) as Error & {
        status?: number;
      };
      err.status = 400;
      throw err;
    }

    const managedTask = this.options.store.getTaskBySession(cleanId);
    if (managedTask) {
      const task = await this.sendToTask(managedTask.id, text, mode);
      return { sent: true, managed: true, sessionId: cleanId, mode, task };
    }

    const resolved = await this.options.ctx.sessionController.resolveAgent(cleanId);
    if ('error' in resolved) {
      const err = new Error(`Session not found: ${cleanId}`) as Error & { status?: number };
      err.status = 404;
      throw err;
    }

    await this.sendToSession(cleanId, text, mode);
    const meta = this.extractAgentMeta(resolved.agent);
    return {
      sent: true,
      managed: false,
      sessionId: cleanId,
      mode,
      ...(meta.title ? { title: meta.title } : {}),
      ...(meta.cwd ? { cwd: meta.cwd } : {}),
    };
  }

  async answerTaskOption(taskId: string, option: string): Promise<TaskView> {
    const trimmed = option.trim();
    if (!trimmed) throw new Error('Option must be non-empty');
    return this.sendToTask(taskId, `用户通过看板选择决策方案：「${trimmed}」。请按此方案继续推进。`, 'queue');
  }

  async retryTask(taskId: string, prompt?: string): Promise<TaskView> {
    const task = this.options.store.getTask(taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);
    const retryPrompt = prompt?.trim() || '上一轮执行出现异常，请重新检查并继续推进本任务。';
    return this.sendToTask(taskId, retryPrompt, 'queue');
  }

  async wakeTask(taskId: string, prompt?: string): Promise<TaskView> {
    const task = this.options.store.getTask(taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);
    const isPlaceholder = task.summary === '已排期等待执行' || task.summary === '待补充细节后执行';
    const wakePrompt =
      prompt?.trim() ||
      task.description?.trim() ||
      (task.summary && !isPlaceholder ? task.summary : `请开始执行任务：「${task.title}」`);
    return this.sendToTask(taskId, wakePrompt, 'queue');
  }

  /** Zero-token state update directly on persistent task record. */
  async updateTaskFields(
    taskId: string,
    patch: Partial<Omit<Task, 'id' | 'createdAt'>>,
  ): Promise<TaskView> {
    const updated = this.options.store.updateTask(taskId, patch, this.options.now().toISOString());
    if (!updated) throw new Error(`Task not found: ${taskId}`);
    if (patch.model && this.options.ctx.agents.get(updated.sessionId)) {
      await this.applyModelSelection(updated.sessionId, patch.model);
    }
    this.syncWorkspaceBoard(updated.cwd);
    this.notifyExternalChange('task-updated');
    return this.getTaskView(updated.id)!;
  }

  completeTask(taskId: string, options?: { forceArchive?: boolean; recurringActive?: boolean }): TaskView {
    const existing = this.options.store.getTask(taskId);
    if (!existing) throw new Error(`Task not found: ${taskId}`);

    const isRecurringActive =
      !options?.forceArchive && (options?.recurringActive ?? (existing.schedule?.mode === 'recurring' && !existing.schedule.paused));

    const updated = this.options.store.updateTask(
      taskId,
      {
        status: isRecurringActive ? 'paused' : 'done',
        attention: false,
        attentionReason: undefined,
        ask: undefined,
        options: undefined,
        lastError: undefined,
        snoozedUntil: undefined,
      },
      this.options.now().toISOString(),
    );
    if (!updated) throw new Error(`Task not found: ${taskId}`);
    this.syncWorkspaceBoard(updated.cwd);
    this.notifyExternalChange(isRecurringActive ? 'task-acknowledged' : 'task-completed');
    return this.getTaskView(updated.id)!;
  }

  reopenTask(
    taskId: string,
    restore?: Partial<Pick<Task, 'status' | 'attention' | 'attentionReason' | 'ask' | 'options' | 'lastError' | 'snoozedUntil' | 'summary'>>,
  ): TaskView {
    const patch: Partial<Omit<Task, 'id' | 'createdAt'>> = restore ?? {
      status: 'waiting_user',
      attention: true,
      attentionReason: 'completed',
      snoozedUntil: undefined,
    };
    const updated = this.options.store.updateTask(taskId, patch, this.options.now().toISOString());
    if (!updated) throw new Error(`Task not found: ${taskId}`);
    this.syncWorkspaceBoard(updated.cwd);
    this.notifyExternalChange('task-reopened');
    return this.getTaskView(updated.id)!;
  }

  snoozeTask(taskId: string, untilIso: string, action: SnoozeAction = 'notify'): TaskView {
    const updated = this.options.store.updateTask(
      taskId,
      {
        status: 'paused',
        attention: false,
        attentionReason: undefined,
        snoozedUntil: untilIso,
        snoozeAction: action,
        nextNudgeAt: undefined,
      },
      this.options.now().toISOString(),
    );
    if (!updated) throw new Error(`Task not found: ${taskId}`);
    this.syncWorkspaceBoard(updated.cwd);
    this.notifyExternalChange('task-snoozed');
    return this.getTaskView(updated.id)!;
  }

  deleteTask(taskId: string): boolean {
    const existing = this.options.store.getTask(taskId);
    const deleted = this.options.store.deleteTask(taskId);
    if (deleted) {
      if (existing) this.syncWorkspaceBoard(existing.cwd);
      this.notifyExternalChange('task-deleted');
    }
    return deleted;
  }

  /** Structured worker self-report (`autopilot_report` tool). */
  recordWorkerReport(taskId: string, report: WorkerReportInput): TaskView {
    const task = this.options.store.getTask(taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);

    const isProgress = report.status === 'progress';
    if (!isProgress) {
      this.structuredReportedSessions.add(task.sessionId);
    }

    const updated = this.options.store.updateTask(
      task.id,
      {
        summary: report.summary.trim(),
        ask: report.ask,
        options: report.options?.length ? report.options : undefined,
        deliverables: report.deliverables?.length ? report.deliverables : undefined,
        attention: !isProgress,
        attentionReason: isProgress ? undefined : report.status === 'done' ? 'completed' : 'blocked',
        status: isProgress ? 'active' : 'waiting_user',
        lastError: undefined,
        snoozedUntil: undefined,
      },
      this.options.now().toISOString(),
    );
    this.syncWorkspaceBoard(task.cwd);
    this.notifyExternalChange('worker-report');
    return this.getTaskView(updated!.id)!;
  }

  async readTaskTail(taskId: string, limit = 6): Promise<{ task: TaskView; turns: TranscriptTurn[] }> {
    const task = this.options.store.getTask(taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);
    const agent = await this.ensureSession(task.sessionId, task.cwd, task.title);
    const turns = extractTurns(agent.session.snapshotEvents());
    return { task: this.getTaskView(task.id)!, turns: turns.slice(-Math.max(1, limit)) };
  }

  async readSessionTail(
    sessionId: string,
    limit = 6,
  ): Promise<
    | { managed: true; sessionId: string; task: TaskView; turns: TranscriptTurn[] }
    | { managed: false; sessionId: string; title?: string; cwd?: string; status: string; turns: TranscriptTurn[] }
  > {
    const cleanId = sessionId.trim();
    if (!cleanId) throw new Error('sessionId must be non-empty');
    if (isTriageSessionId(cleanId) || isDistillSessionId(cleanId)) {
      const err = new Error(`Internal ephemeral session cannot be read: ${cleanId}`) as Error & { status?: number };
      err.status = 400;
      throw err;
    }

    const managedTask = this.options.store.getTaskBySession(cleanId);
    if (managedTask) {
      const tail = await this.readTaskTail(managedTask.id, limit);
      return { managed: true, sessionId: cleanId, ...tail };
    }

    const resolved = await this.options.ctx.sessionController.resolveAgent(cleanId);
    if ('error' in resolved) {
      const err = new Error(`Session not found: ${cleanId}`) as Error & { status?: number };
      err.status = 404;
      throw err;
    }
    const meta = this.extractAgentMeta(resolved.agent);
    const turns = extractTurns(resolved.agent.session.snapshotEvents());
    return {
      managed: false,
      sessionId: cleanId,
      ...(meta.title ? { title: meta.title } : {}),
      ...(meta.cwd ? { cwd: meta.cwd } : {}),
      status: resolved.agent.status ?? 'idle',
      turns: turns.slice(-Math.max(1, limit)),
    };
  }

  async sendToMaster(
    text: string,
    mode: DshPromptMode = 'steer',
    options?: { isUserMessage?: boolean; triggerSignals?: string[] },
  ): Promise<void> {
    const deliver = async (): Promise<void> => {
      const master = await this.ensureMaster();
      const countAsUserTurn = options?.isUserMessage ?? true;
      const { result: tail, commit } = this.contextSync.prepareTailUpdate({
        events: master.session.snapshotEvents(),
        countAsUserTurn,
        triggerSignals: options?.triggerSignals,
      });
      const payload = tail.text ? `${tail.text}\n\n${text}` : text;
      await this.sendToSession(this.masterSessionId, payload, mode);
      commit();
      this.notifyExternalChange('master-prompt');
    };
    const next = this.masterSendChain.then(deliver, deliver);
    this.masterSendChain = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  async sendToSession(sessionId: string, text: string, mode: DshPromptMode = 'queue'): Promise<void> {
    const { ctx } = this.options;
    if (ctx.sessionController.prompt) {
      const controller = new AbortController();
      const result = await ctx.sessionController.prompt(
        {
          requestId: randomUUID(),
          sessionId,
          mode,
          content: [{ type: 'text', text }],
        },
        controller.signal,
      );
      if (result && typeof result === 'object') {
        if ('error' in result && result.error) throw new Error(formatErrorMessage(result.error));
        if ('accepted' in result && result.accepted === false) throw new Error(`Prompt rejected for ${sessionId}`);
      }
      return;
    }
    const agent = await this.resolveExistingAgent(sessionId);
    if (agent?.prompt) {
      await agent.prompt(text, { mode });
      return;
    }
    throw new Error(`DSH runtime does not expose sessionController.prompt or agent.prompt for ${sessionId}`);
  }

  private async ensureSession(
    sessionId: string,
    cwd: string,
    title: string,
    options?: { ephemeral?: boolean },
  ): Promise<DshAgent> {
    const { ctx } = this.options;
    let resolved = await ctx.sessionController.resolveAgent(sessionId);
    let created = false;
    if ('error' in resolved && resolved.error.code === 'session/not-found') {
      if (options?.ephemeral && ctx.workspaceRegistry.archiveSession) {
        try {
          await ctx.sessionController.create({ sessionId, cwd });
        } catch {
          const workspace = await ctx.workspaceRegistry.create(cwd);
          await ctx.sessionController.create({ sessionId, workspaceId: workspace.id });
        }
      } else {
        const workspace = await ctx.workspaceRegistry.create(cwd);
        await ctx.sessionController.create({ sessionId, workspaceId: workspace.id });
      }
      resolved = await ctx.sessionController.resolveAgent(sessionId);
      created = true;
    }
    if ('error' in resolved) {
      throw new Error(resolved.error.message ?? resolved.error.code);
    }
    if (created) {
      try {
        await ctx.sessionController.rename({ sessionId, title });
      } catch (error) {
        ctx.logger?.warn?.(`[dsh-autopilot] failed to rename session "${sessionId}":`, error);
      }
    }
    this.decorate(resolved.agent);
    return resolved.agent;
  }

  private async resolveExistingAgent(sessionId: string): Promise<DshAgent | undefined> {
    const inMemory = this.options.ctx.agents.get(sessionId);
    if (inMemory) return inMemory;
    const resolved = await this.options.ctx.sessionController.resolveAgent(sessionId);
    return 'agent' in resolved ? resolved.agent : undefined;
  }

  private decorate(agent: DshAgent, taskBySession?: ReadonlyMap<string, Task>): boolean {
    if (this.agentDisposers.has(agent.id)) return false;
    const isMaster = agent.id === this.masterSessionId;
    const isTriage = !isMaster && isTriageSessionId(agent.id) && this.triage.hasRun(agent.id);
    const isDistill = !isMaster && !isTriage && isDistillSessionId(agent.id) && this.activeDistillSessions.has(agent.id);
    const task =
      isMaster || isTriage || isDistill
        ? undefined
        : taskBySession
          ? taskBySession.get(agent.id)
          : this.options.store.getTaskBySession(agent.id);
    if (!isMaster && !isTriage && !isDistill && !task) return false;

    const disposers: Disposer[] = [];
    this.agentDisposers.set(agent.id, disposers);
    if (!isMaster && !isTriage && !isDistill && !this.lastReportedTurnCount.has(agent.id)) {
      this.lastReportedTurnCount.set(agent.id, extractTurns(agent.session.snapshotEvents()).length);
    }

    // Freeze the triage / distill session prompt once per ephemeral run so multi-step tool calls keep 100% KV cache.
    const frozenTriagePrompt = isTriage
      ? buildTriagePrompt(
          this.options.memory.dual.readGlobalStaticFiles().proactivePolicy,
          this.compileMasterContext().dynamicDashboard,
        )
      : undefined;
    // DSH restrictions mask global tools; the two scoped memory tools remain visible.
    if (isDistill) disposers.push(agent.ctx.tools.restrict({ allow: [] }));
    const memoryRole = this.activeDistillSessions.get(agent.id);
    const frozenDistillPrompt = memoryRole === 'consolidate'
      ? '你负责整理长期记忆。只使用 autopilot_memory_find 检索和 autopilot_memory_propose 提交 replace_section 提案，供用户审批。'
      : isDistill ? buildDistillPrompt(this.options.memory.buildContextMemoryBlock('master')) : undefined;

    disposers.push(
      agent.ctx.systemPrompt.section({
        name: 'dsh-autopilot',
        order: 910,
        interpolate: false,
        // Phase 1 KV-Safe: Master freezes Layer 1 between compactions (0% prefix churn);
        // dynamic state & memory file edits flow via append-only tail blocks / autopilot_context_sync.
        // Worker static prompts are also frozen between true compactions so mutable task metadata
        // does not emit DSH 0.3.x `system/message` prospective deltas on every step.
        text: () => {
          if (isMaster) {
            const frozen = this.contextSync.getFrozenSystemPrompt(agent.session.snapshotEvents());
            this.telemetry.recordPromptEval({
              staticPrefix: frozen.text,
              dynamicDashboard: '',
              fullPrompt: frozen.text,
            });
            return frozen.text;
          }
          if (isTriage) {
            return frozenTriagePrompt!;
          }
          if (isDistill) {
            return frozenDistillPrompt!;
          }
          const events = agent.session.snapshotEvents();
          const compactionCount = countTrueCompactionEvents(events);
          const eventCount = events.length;
          const cached = this.workerFrozenPrompts.get(agent.id);
          const resetDetected =
            !cached ||
            compactionCount > cached.compactionCount ||
            (cached.eventCount > 0 && eventCount < cached.eventCount);
          if (resetDetected) {
            const latestTask = this.options.store.getTask(task!.id) ?? task!;
            const text = this.workerPrompt(latestTask);
            this.workerFrozenPrompts.set(agent.id, { text, compactionCount, eventCount });
            return text;
          }
          cached.eventCount = eventCount;
          cached.compactionCount = compactionCount;
          return cached.text;
        },
      }),
    );

    const role = isMaster ? 'master' : isTriage ? 'triage' : isDistill ? this.activeDistillSessions.get(agent.id)! : 'worker';
    for (const tool of this.options.toolsFor(role, task, agent.id)) {
      disposers.push(agent.ctx.tools.register(tool));
    }
    return true;
  }

  private releaseAgent(sessionId: string): void {
    this.workerFrozenPrompts.delete(sessionId);
    const disposers = this.agentDisposers.get(sessionId);
    if (!disposers) return;
    this.agentDisposers.delete(sessionId);
    for (const dispose of disposers.reverse()) {
      try {
        dispose();
      } catch {
        // Ignore individual cleanup errors during teardown.
      }
    }
  }

  private onAgentError(agent: DshAgent, error: unknown): void {
    if (isDistillSessionId(agent.id)) {
      this.finishDistill(agent.id, false);
      void this.cleanupTriageSession(agent.id);
      return;
    }

    if (isTriageSessionId(agent.id)) {
      void this.finishTriage(agent.id, undefined, formatErrorMessage(error)).catch((err) => {
        this.options.ctx.logger?.warn?.('[dsh-autopilot] triage error fallback delivery failed:', err);
      });
      return;
    }

    const task = this.options.store.getTaskBySession(agent.id);
    if (!task) return;
    this.erroredInCurrentRun.add(agent.id);
    const msg = formatErrorMessage(error);
    this.options.store.updateTask(
      task.id,
      {
        status: 'waiting_user',
        attention: true,
        attentionReason: 'error',
        lastError: msg,
        summary: `执行出错：${msg}`,
      },
      this.options.now().toISOString(),
    );
    this.syncWorkspaceBoard(task.cwd);
    this.notifyExternalChange('agent-error');
  }

  private async onAgentIdle(agent: DshAgent): Promise<void> {
    if (isDistillSessionId(agent.id)) {
      this.finishDistill(agent.id, true);
      this.notifyExternalChange('memory-distill-finished');
      await this.cleanupTriageSession(agent.id);
      return;
    }

    if (isTriageSessionId(agent.id)) {
      const run = this.triage.getRun(agent.id);
      if (!run?.dispatched) return;
      const turns = extractTurns(agent.session.snapshotEvents());
      const lastAssistant = [...turns].reverse().find((item) => item.role === 'assistant');
      await this.finishTriage(agent.id, lastAssistant?.text);
      return;
    }

    this.journalAgent(agent);
    if (agent.id === this.masterSessionId) {
      const events = agent.session.snapshotEvents();
      this.telemetry.ingestSessionEvents(events);
      this.telemetry.persist();
      if (this.options.memory.hasExternalDistiller() && this.options.memory.shouldAutoDistillOnIdle(agent.id)) {
        const res = await this.distillPending(undefined, agent.id);
        if (res.sessionsChecked > 0) this.options.memory.markAutoDistilled(agent.id);
      }
      return;
    }

    const task = this.options.store.getTaskBySession(agent.id);
    if (!task) return;
    const turns = extractTurns(agent.session.snapshotEvents());

    const errored = this.erroredInCurrentRun.delete(agent.id);
    const hadStructuredReport = this.structuredReportedSessions.delete(agent.id);
    const lastReported = this.lastReportedTurnCount.get(agent.id) ?? 0;

    if (errored) {
      this.syncWorkspaceBoard(task.cwd);
      return;
    }

    let reportSummary = task.summary;
    if (!hadStructuredReport) {
      if (turns.length <= lastReported) {
        this.syncWorkspaceBoard(task.cwd);
        return;
      }
      const lastAssistant = [...turns].reverse().find((item) => item.role === 'assistant');
      if (!lastAssistant) {
        this.syncWorkspaceBoard(task.cwd);
        return;
      }
      reportSummary = lastAssistant.text.replace(/\s+/g, ' ').slice(0, 220);
      this.options.store.updateTask(
        task.id,
        {
          summary: reportSummary,
          status: 'waiting_user',
          attention: true,
          attentionReason: 'completed',
          lastError: undefined,
        },
        this.options.now().toISOString(),
      );
      this.syncWorkspaceBoard(task.cwd);
      this.notifyExternalChange('worker-idle');
    } else {
      this.syncWorkspaceBoard(task.cwd);
    }

    this.lastReportedTurnCount.set(agent.id, turns.length);

    const settings = this.options.store.readSettings();
    const shouldWakeMaster = Boolean(settings.wakeMasterOnWorkerDone || this.options.wakeMasterOnWorkerDone);
    if (shouldWakeMaster) {
      this.options.inbox.enqueue({
        dedupeKey: `worker-report:${task.id}:${turns.length}`,
        kind: 'worker-report',
        title: `子会话完成本轮处理：${task.title}`,
        body: reportSummary,
        taskId: task.id,
        sessionId: task.sessionId,
      });
      await this.drainInbox();
    }

    if (this.options.memory.hasExternalDistiller() && this.options.memory.shouldAutoDistillOnIdle(agent.id)) {
      const res = await this.distillPending(undefined, agent.id);
      if (res.sessionsChecked > 0) this.options.memory.markAutoDistilled(agent.id);
    }
  }
}
