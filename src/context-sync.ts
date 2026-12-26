import { createHash } from 'node:crypto';
import type { MemoryManager } from './memory.ts';
import {
  compileMasterContext,
  formatSettingsSummary,
  formatTaskLine,
  formatUnmanagedSessionLine,
  formatWorkspaceLines,
  type WorkspaceBoardDigest,
} from './prompts.ts';
import { normalizeProjectCwd, projectKeyForCwd, type AutopilotStore } from './store.ts';
import { renderBundledSkillsBlock } from './skills.ts';
import type {
  AutopilotSettings,
  DshSessionEvent,
  MasterContextSyncConfig,
  MasterContextSyncResult,
  TaskView,
  UnmanagedSessionSummary,
  WorkspaceSummary,
} from './types.ts';

const DEFAULT_FULL_EVERY_TURNS = 10;
const DEFAULT_FULL_MAX_AGE_MINUTES = 90;
const DEFAULT_DISPATCH_MAX_CHARS = 2_400;
const DEFAULT_BOARD_MAX_CHARS = 1_600;
const ACTIVE_BOARD_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const UPCOMING_TASK_WINDOW_MS = 48 * 60 * 60 * 1000;

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 16);
}

function truncateWithNote(text: string, maxChars: number, relPath: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return trimmed;
  return `${trimmed.slice(0, Math.max(200, maxChars - 80)).trimEnd()}\n…（已按预算截断，全文请直接读取 ${relPath}）`;
}

/**
 * Identifies true context compaction reset events while excluding routine
 * tool-result pruning (`compaction/prune`), lock markers (`compaction/start`),
 * and failed compactions (`compaction/end` with `data.error`).
 * Deduplicates paired `compaction/summary` + `compaction/end` sharing a `compactionId`.
 */
export function isTrueCompactionEvent(
  ev: DshSessionEvent,
  seenCompactionIds?: Set<string>,
): boolean {
  if (typeof ev.type !== 'string') return false;
  const type = ev.type.trim().toLowerCase();
  if (!type || !type.includes('compact')) return false;
  if (type === 'compaction/prune' || type === 'compaction/start') return false;

  const data = ev.data && typeof ev.data === 'object' ? (ev.data as Record<string, unknown>) : undefined;
  const compactionId = typeof data?.compactionId === 'string' && data.compactionId ? data.compactionId : undefined;

  if (type === 'compaction/summary') {
    if (compactionId && seenCompactionIds) {
      if (seenCompactionIds.has(compactionId)) return false;
      seenCompactionIds.add(compactionId);
    }
    return true;
  }

  if (type === 'compaction/end') {
    if (data?.error !== undefined && data.error !== null && data.error !== '') return false;
    if (compactionId && seenCompactionIds) {
      if (seenCompactionIds.has(compactionId)) return false;
      seenCompactionIds.add(compactionId);
    }
    return true;
  }

  // Legacy compaction event names (e.g. `session/compacted`, `session/compaction`).
  return true;
}

export function countTrueCompactionEvents(events: readonly DshSessionEvent[]): number {
  let count = 0;
  const seenCompactionIds = new Set<string>();
  for (const ev of events) {
    if (isTrueCompactionEvent(ev, seenCompactionIds)) count += 1;
  }
  return count;
}

function countCompactionEvents(events: readonly DshSessionEvent[]): number {
  return countTrueCompactionEvents(events);
}

function countRealUserTurns(events: readonly DshSessionEvent[]): number {
  let count = 0;
  for (const ev of events) {
    if (ev.type === 'user/message') {
      const sourceKind = ev.data?.source?.kind;
      if (sourceKind === undefined || sourceKind === 'user') count += 1;
    } else if (ev.role === 'user') {
      count += 1;
    }
  }
  return count;
}

function isUpcomingSoon(task: TaskView, nowMs: number): boolean {
  for (const iso of [task.deadline, task.nextNudgeAt, task.snoozedUntil]) {
    if (!iso) continue;
    const ts = Date.parse(iso);
    if (Number.isFinite(ts) && ts - nowMs <= UPCOMING_TASK_WINDOW_MS) return true;
  }
  return false;
}

interface LiveMasterSnapshot {
  nowIso: string;
  nowMs: number;
  memoryFiles: Map<string, string>;
  settings: AutopilotSettings;
  settingsText: string;
  dispatchState: string;
  workspaces: WorkspaceSummary[];
  workspaceBoards: WorkspaceBoardDigest[];
  expandedTasks: TaskView[];
  foldedLaterCount: number;
  unmanagedSessions: UnmanagedSessionSummary[];
  pendingCandidatesCount: number;
  memoryIndexSummary: string;
  sectionHashes: {
    settings: string;
    dispatchState: string;
    workspaces: Record<string, string>;
    tasks: Record<string, string>;
    unmanagedSessions: Record<string, string>;
    foldedLaterCount: string;
    pendingCount: string;
    memoryIndexSummary: string;
  };
  combinedHash: string;
}

interface DeliveredDigest {
  combinedHash: string;
  sectionHashes: LiveMasterSnapshot['sectionHashes'];
  memoryFileHashes: Map<string, string>;
  taskLines: Map<string, string>;
  unmanagedSessionLines: Map<string, string>;
  workspaceEntries: Map<string, { label: string; summaryLine: string; board?: WorkspaceBoardDigest }>;
  pendingCandidatesCount: number;
  foldedLaterCount: number;
}

export interface MasterContextSyncDeps {
  store: AutopilotStore;
  memory: MemoryManager;
  listWorkspaces: (openTasks?: TaskView[]) => WorkspaceSummary[];
  listOpenTasks: () => TaskView[];
  listUnmanagedSessions?: () => UnmanagedSessionSummary[];
  now: () => Date;
  config?: MasterContextSyncConfig;
}

/**
 * Phase 1 KV-Safe Master Context Manager:
 * - Freezes Master `systemPrompt` byte-for-byte between context compactions/reopens (0% prefix churn).
 * - Delivers long-term memory file edits + Layer 2 dashboard updates via append-only tail blocks
 *   (Full Snapshot on initial / compaction / turn-threshold / time-threshold; Hash Delta on local change;
 *   0 bytes when unchanged).
 */
export class MasterContextSync {
  private readonly deps: MasterContextSyncDeps;
  private readonly fullSnapshotEveryTurns: number;
  private readonly fullSnapshotMaxAgeMs: number;
  private readonly dispatchStateMaxChars: number;
  private readonly boardMaxCharsPerWorkspace: number;

  private frozenSystemPrompt?: string;
  private frozenMemoryHashes = new Map<string, string>();
  private freezeEpoch = 0;
  private resetVersion = 0;
  private frozenAtResetVersion = -1;

  private lastObservedEventCount = 0;
  private lastObservedCompactionCount = 0;
  private lastObservedUserTurns = 0;
  private pendingInjectedUserTurns = 0;

  private userTurnsSinceFullSnapshot = 0;
  private lastFullSnapshotAtMs = 0;
  private needsFullSnapshot = true;
  private lastDelivered?: DeliveredDigest;

  constructor(deps: MasterContextSyncDeps) {
    this.deps = deps;
    this.fullSnapshotEveryTurns = Math.max(1, deps.config?.fullSnapshotEveryTurns ?? DEFAULT_FULL_EVERY_TURNS);
    this.fullSnapshotMaxAgeMs =
      Math.max(1, deps.config?.fullSnapshotMaxAgeMinutes ?? DEFAULT_FULL_MAX_AGE_MINUTES) * 60_000;
    this.dispatchStateMaxChars = Math.max(400, deps.config?.dispatchStateMaxChars ?? DEFAULT_DISPATCH_MAX_CHARS);
    this.boardMaxCharsPerWorkspace = Math.max(400, deps.config?.boardMaxCharsPerWorkspace ?? DEFAULT_BOARD_MAX_CHARS);
  }

  resetSession(): void {
    this.resetVersion++;
    this.needsFullSnapshot = true;
    this.lastObservedEventCount = 0;
    this.lastObservedCompactionCount = 0;
    this.lastObservedUserTurns = 0;
    this.pendingInjectedUserTurns = 0;
    this.lastDelivered = undefined;
  }

  private collectLongTermMemoryFiles(): Map<string, string> {
    const files = new Map<string, string>();
    const globalMd = this.deps.memory.dual.readGlobalStaticFiles();
    if (globalMd.persona) files.set('long_term/global/persona.md', globalMd.persona);
    if (globalMd.userProfile) files.set('long_term/global/user_profile.md', globalMd.userProfile);
    if (globalMd.proactivePolicy) files.set('long_term/global/proactive_policy.md', globalMd.proactivePolicy);

    for (const profile of this.deps.memory.dual.readWorkspaceProfiles()) {
      files.set(profile.relPath, profile.content);
    }

    const skills = renderBundledSkillsBlock(this.deps.store.readSettings());
    if (skills) files.set('skill:autopilot-memory', skills);
    return files;
  }

  private buildMasterMemoryBlockWithProfiles(): string {
    const base = this.deps.memory.buildContextMemoryBlock('master');
    const profiles = this.deps.memory.dual.readWorkspaceProfiles();
    if (!profiles.length) return base;
    const extra = profiles.map((p) => `### ${p.relPath}\n${p.content}`).join('\n\n');
    return `${base}\n\n${extra}`.trim();
  }

  private observeSessionEvents(events?: readonly DshSessionEvent[]): { resetDetected: boolean } {
    if (!events) return { resetDetected: false };

    const eventCount = events.length;
    const compactionCount = countCompactionEvents(events);
    const userTurns = countRealUserTurns(events);

    const resetDetected =
      compactionCount > this.lastObservedCompactionCount ||
      (this.lastObservedEventCount > 0 && eventCount < this.lastObservedEventCount);

    if (resetDetected) {
      this.resetVersion += 1;
      this.needsFullSnapshot = true;
      this.pendingInjectedUserTurns = 0;
      this.lastObservedUserTurns = userTurns;
    } else if (userTurns > this.lastObservedUserTurns) {
      const observedDelta = userTurns - this.lastObservedUserTurns;
      const consumedPending = Math.min(observedDelta, this.pendingInjectedUserTurns);
      this.pendingInjectedUserTurns -= consumedPending;
      const nativeUserTurns = observedDelta - consumedPending;
      if (nativeUserTurns > 0) {
        this.userTurnsSinceFullSnapshot += nativeUserTurns;
      }
      this.lastObservedUserTurns = userTurns;
    }

    this.lastObservedEventCount = eventCount;
    this.lastObservedCompactionCount = compactionCount;
    return { resetDetected };
  }

  private captureLiveState(): LiveMasterSnapshot {
    const now = this.deps.now();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();

    const memoryFiles = this.collectLongTermMemoryFiles();
    const settings = this.deps.store.readSettings();
    const settingsText = formatSettingsSummary(settings);

    const rawDispatch = this.deps.memory.dual.readDispatchState();
    const dispatchState = rawDispatch
      ? truncateWithNote(rawDispatch, this.dispatchStateMaxChars, 'runtime/orchestrator/dispatch_state.md')
      : '';

    const allOpenTasks = this.deps.listOpenTasks();
    const workspaces = [...this.deps.listWorkspaces(allOpenTasks)].sort((a, b) =>
      normalizeProjectCwd(a.path).localeCompare(normalizeProjectCwd(b.path)),
    );

    const openTaskCwds = new Set(allOpenTasks.map((t) => normalizeProjectCwd(t.cwd)));
    const workspaceBoards: WorkspaceBoardDigest[] = [];
    const workspaceHashes: Record<string, string> = {};

    for (const ws of workspaces) {
      const norm = normalizeProjectCwd(ws.path);
      const wsKey = projectKeyForCwd(norm);
      const board = this.deps.memory.dual.readWorkspaceBoard(wsKey);
      const isActive = openTaskCwds.has(norm) || (board !== undefined && nowMs - board.updatedAtMs <= ACTIVE_BOARD_WINDOW_MS);
      let boardDigest: WorkspaceBoardDigest | undefined;
      if (board && isActive) {
        boardDigest = {
          path: ws.path,
          ...(ws.title ? { title: ws.title } : {}),
          relPath: board.relPath,
          content: truncateWithNote(board.content, this.boardMaxCharsPerWorkspace, board.relPath),
        };
        workspaceBoards.push(boardDigest);
      }
      workspaceHashes[norm] = sha256(
        JSON.stringify({
          title: ws.title ?? '',
          profileHint: ws.profileHint ?? '',
          boardSummary: ws.boardSummary ?? '',
          board: boardDigest?.content ?? '',
        }),
      );
    }

    const expandedTasks: TaskView[] = [];
    let foldedLaterCount = 0;
    for (const task of allOpenTasks) {
      if (task.column === 'running' || task.column === 'needs_you' || task.column === 'triage' || isUpcomingSoon(task, nowMs)) {
        expandedTasks.push(task);
      } else {
        foldedLaterCount += 1;
      }
    }

    const taskHashes: Record<string, string> = {};
    for (const task of expandedTasks) {
      taskHashes[task.id] = sha256(formatTaskLine(task));
    }

    const unmanagedSessions = this.deps.listUnmanagedSessions?.() ?? [];
    const unmanagedSessionHashes: Record<string, string> = {};
    for (const session of unmanagedSessions) {
      unmanagedSessionHashes[session.sessionId] = sha256(formatUnmanagedSessionLine(session));
    }

    const pendingCandidatesCount = Math.max(
      this.deps.memory.listCandidates().length,
      this.deps.memory.listProposals('pending').length,
    );

    const longTermCount = this.deps.memory.dual.countMarkdownFiles('long_term');
    const runtimeCount = this.deps.memory.dual.countMarkdownFiles('runtime');
    const memoryIndexSummary = `记忆索引概览：long_term ${longTermCount} 篇 / runtime ${runtimeCount} 篇 / 待审提案 ${pendingCandidatesCount} 条`;

    const sectionHashes: LiveMasterSnapshot['sectionHashes'] = {
      settings: sha256(settingsText),
      dispatchState: sha256(dispatchState),
      workspaces: workspaceHashes,
      tasks: taskHashes,
      unmanagedSessions: unmanagedSessionHashes,
      foldedLaterCount: String(foldedLaterCount),
      pendingCount: String(pendingCandidatesCount),
      memoryIndexSummary: sha256(memoryIndexSummary),
    };

    const memHashRecord: Record<string, string> = {};
    for (const [k, v] of memoryFiles.entries()) memHashRecord[k] = sha256(v);
    const combinedHash = sha256(JSON.stringify({ sectionHashes, memHashRecord }));

    return {
      nowIso,
      nowMs,
      memoryFiles,
      settings,
      settingsText,
      dispatchState,
      workspaces,
      workspaceBoards,
      expandedTasks,
      foldedLaterCount,
      unmanagedSessions,
      pendingCandidatesCount,
      memoryIndexSummary,
      sectionHashes,
      combinedHash,
    };
  }

  /**
   * Returns Master's frozen Layer 1 system prompt.
   * Rebuilds ONLY on initial cold start or when context compaction / session reset is detected.
   */
  getFrozenSystemPrompt(events?: readonly DshSessionEvent[]): { text: string; rebuilt: boolean; epoch: number } {
    this.observeSessionEvents(events);
    if (this.frozenSystemPrompt !== undefined && this.frozenAtResetVersion === this.resetVersion) {
      return { text: this.frozenSystemPrompt, rebuilt: false, epoch: this.freezeEpoch };
    }

    const memoryFiles = this.collectLongTermMemoryFiles();
    const memoryBlock = this.buildMasterMemoryBlockWithProfiles();
    const bundledSkillsBlock = renderBundledSkillsBlock(this.deps.store.readSettings());
    const compiled = compileMasterContext({
      memoryBlock,
      bundledSkillsBlock,
      openTasks: [],
    });

    this.frozenSystemPrompt = compiled.staticPrefix;
    this.freezeEpoch += 1;
    this.frozenAtResetVersion = this.resetVersion;
    this.frozenMemoryHashes = new Map();
    for (const [k, v] of memoryFiles.entries()) {
      this.frozenMemoryHashes.set(k, sha256(v));
    }
    this.needsFullSnapshot = true;

    return { text: this.frozenSystemPrompt, rebuilt: true, epoch: this.freezeEpoch };
  }

  /** Compiles a fresh, un-frozen Master context (used for previews, diagnostics, and full baseline snapshots). */
  compileLiveMasterContext(triggerSignals?: string[]) {
    const live = this.captureLiveState();
    const bundledSkillsBlock = renderBundledSkillsBlock(live.settings);
    return compileMasterContext({
      memoryBlock: this.buildMasterMemoryBlockWithProfiles(),
      bundledSkillsBlock,
      openTasks: live.expandedTasks,
      foldedLaterCount: live.foldedLaterCount,
      unmanagedSessions: live.unmanagedSessions,
      settings: live.settings,
      workspaces: live.workspaces,
      dispatchState: live.dispatchState,
      workspaceBoards: live.workspaceBoards,
      memoryIndexSummary: live.memoryIndexSummary,
      pendingCandidatesCount: live.pendingCandidatesCount,
      nowIso: live.nowIso,
      ...(triggerSignals?.length ? { triggerSignals } : {}),
    });
  }

  /**
   * Builds the append-only tail update (Full Snapshot / Hash Delta / 0-byte unchanged)
   * and commits delivery state immediately (used by synchronous tool calls like `autopilot_context_sync`).
   */
  buildTailUpdate(options?: {
    events?: readonly DshSessionEvent[];
    sinceHash?: string;
    forceFull?: boolean;
    triggerSignals?: string[];
    countAsUserTurn?: boolean;
  }): MasterContextSyncResult {
    const { result, commit } = this.prepareTailUpdate(options);
    commit();
    return result;
  }

  /**
   * Prepares the append-only tail update without advancing delivery state until `commit()`
   * is called after the host confirms prompt delivery.
   */
  prepareTailUpdate(options?: {
    events?: readonly DshSessionEvent[];
    sinceHash?: string;
    forceFull?: boolean;
    triggerSignals?: string[];
    countAsUserTurn?: boolean;
  }): { result: MasterContextSyncResult; commit: () => void } {
    // Ensure frozen baseline is up to date (idempotent: only rebuilds on cold start or compaction reset).
    this.getFrozenSystemPrompt(options?.events);

    const projectedTurns = this.userTurnsSinceFullSnapshot + (options?.countAsUserTurn ? 1 : 0);

    const live = this.captureLiveState();
    const prev = this.lastDelivered;

    let fullReason: string | null = null;
    if (options?.forceFull) {
      fullReason = 'force-full';
    } else if (!prev) {
      fullReason = 'initial';
    } else if (this.needsFullSnapshot) {
      fullReason = 'compaction-reset';
    } else if (options?.sinceHash && options.sinceHash !== prev.combinedHash) {
      fullReason = 'hash-mismatch';
    } else if (projectedTurns >= this.fullSnapshotEveryTurns) {
      fullReason = 'turn-threshold';
    } else if (live.nowMs - this.lastFullSnapshotAtMs >= this.fullSnapshotMaxAgeMs) {
      fullReason = 'time-threshold';
    }

    const memoryFileHashes = new Map<string, string>();
    for (const [k, v] of live.memoryFiles.entries()) memoryFileHashes.set(k, sha256(v));

    const taskLines = new Map<string, string>();
    for (const t of live.expandedTasks) taskLines.set(t.id, formatTaskLine(t));

    const unmanagedSessionLines = new Map<string, string>();
    for (const s of live.unmanagedSessions) unmanagedSessionLines.set(s.sessionId, formatUnmanagedSessionLine(s));

    const boardByNorm = new Map(live.workspaceBoards.map((b) => [normalizeProjectCwd(b.path), b]));
    const workspaceEntries = new Map<string, { label: string; summaryLine: string; board?: WorkspaceBoardDigest }>();
    for (const ws of live.workspaces) {
      const norm = normalizeProjectCwd(ws.path);
      const label = ws.title && ws.title !== ws.path ? `${ws.title} (${ws.path})` : ws.path;
      const summaryLine = formatWorkspaceLines([ws]);
      workspaceEntries.set(norm, { label, summaryLine, board: boardByNorm.get(norm) });
    }

    let committed = false;
    const makeCommit = (mode: 'full' | 'delta' | 'unchanged') => () => {
      if (committed) return;
      committed = true;
      if (options?.countAsUserTurn) {
        this.userTurnsSinceFullSnapshot += 1;
        this.pendingInjectedUserTurns += 1;
      }
      if (mode === 'full' || mode === 'delta') {
        this.lastDelivered = {
          combinedHash: live.combinedHash,
          sectionHashes: live.sectionHashes,
          memoryFileHashes,
          taskLines,
          unmanagedSessionLines,
          workspaceEntries,
          pendingCandidatesCount: live.pendingCandidatesCount,
          foldedLaterCount: live.foldedLaterCount,
        };
      }
      if (mode === 'full') {
        this.userTurnsSinceFullSnapshot = 0;
        this.lastFullSnapshotAtMs = live.nowMs;
        this.needsFullSnapshot = false;
      }
    };

    if (fullReason) {
      const memoryDiffBlocks = this.formatMemoryDiffBlocks(live.memoryFiles, this.frozenMemoryHashes);
      const compiled = compileMasterContext({
        memoryBlock: '', // Only the dynamic dashboard is sent in the tail.
        openTasks: live.expandedTasks,
        foldedLaterCount: live.foldedLaterCount,
        unmanagedSessions: live.unmanagedSessions,
        settings: live.settings,
        workspaces: live.workspaces,
        dispatchState: live.dispatchState,
        workspaceBoards: live.workspaceBoards,
        memoryIndexSummary: live.memoryIndexSummary,
        pendingCandidatesCount: live.pendingCandidatesCount,
        nowIso: live.nowIso,
        ...(options?.triggerSignals?.length ? { triggerSignals: options.triggerSignals } : {}),
      });

      const parts = [
        `[Autopilot Context · Full Snapshot (${fullReason}) @ ${live.nowIso} | hash=${live.combinedHash}]`,
        ...(memoryDiffBlocks.length ? ['### 长期记忆文件变更（相对冻结前缀）', ...memoryDiffBlocks, ''] : []),
        compiled.dynamicDashboard,
      ];
      return {
        result: {
          mode: 'full',
          reason: fullReason,
          combinedHash: live.combinedHash,
          nowIso: live.nowIso,
          freezeEpoch: this.freezeEpoch,
          userTurnsSinceFullSnapshot: 0,
          text: parts.join('\n').trim(),
          unchanged: false,
        },
        commit: makeCommit('full'),
      };
    }

    // Delta mode: diff each section against lastDelivered
    const deltaParts: string[] = [];

    const memoryDiffBlocks = this.formatMemoryDiffBlocks(live.memoryFiles, prev!.memoryFileHashes);
    if (memoryDiffBlocks.length) {
      deltaParts.push('### 长期记忆文件变更', ...memoryDiffBlocks);
    }

    if (options?.triggerSignals?.length) {
      deltaParts.push(`确定性触发信号：${options.triggerSignals.join('；')}`);
    }

    if (live.sectionHashes.settings !== prev!.sectionHashes.settings && live.settingsText) {
      deltaParts.push(live.settingsText);
    }

    if (live.sectionHashes.pendingCount !== prev!.sectionHashes.pendingCount) {
      deltaParts.push(`记忆候选区待审变更：${prev!.pendingCandidatesCount} → ${live.pendingCandidatesCount} 条`);
    }

    if (live.sectionHashes.dispatchState !== prev!.sectionHashes.dispatchState) {
      deltaParts.push(
        '### 总管调度态更新 (runtime/orchestrator/dispatch_state.md)',
        live.dispatchState || '（已清空）',
      );
    }

    // Workspace & board diffs
    const wsDeltaLines: string[] = [];
    for (const [norm, hash] of Object.entries(live.sectionHashes.workspaces)) {
      if (prev!.sectionHashes.workspaces[norm] === hash) continue;
      const entry = workspaceEntries.get(norm)!;
      wsDeltaLines.push(entry.summaryLine);
      if (entry.board) {
        wsDeltaLines.push(`#### ${entry.label} [${entry.board.relPath}]`, entry.board.content);
      }
    }
    for (const norm of Object.keys(prev!.sectionHashes.workspaces)) {
      if (!(norm in live.sectionHashes.workspaces)) {
        const old = prev!.workspaceEntries.get(norm);
        wsDeltaLines.push(`- [已移除工作区] ${old?.label ?? norm}`);
      }
    }
    if (wsDeltaLines.length) {
      deltaParts.push('### 工作区与面板变更', ...wsDeltaLines);
    }

    // Task diffs
    const taskDeltaLines: string[] = [];
    for (const [id, hash] of Object.entries(live.sectionHashes.tasks)) {
      if (prev!.sectionHashes.tasks[id] === hash) continue;
      const tag = id in prev!.sectionHashes.tasks ? '[更新]' : '[新增]';
      taskDeltaLines.push(`${tag} ${taskLines.get(id)!}`);
    }
    for (const id of Object.keys(prev!.sectionHashes.tasks)) {
      if (!(id in live.sectionHashes.tasks)) {
        taskDeltaLines.push(`- [已移除/完成/折叠] task_id=${id}`);
      }
    }
    if (live.sectionHashes.foldedLaterCount !== prev!.sectionHashes.foldedLaterCount) {
      taskDeltaLines.push(`- 远期排期/挂起任务数：${prev!.foldedLaterCount} → ${live.foldedLaterCount}`);
    }
    if (taskDeltaLines.length) {
      deltaParts.push('### 任务变更', ...taskDeltaLines);
    }

    // Unmanaged session diffs
    const unmanagedDeltaLines: string[] = [];
    for (const [sid, hash] of Object.entries(live.sectionHashes.unmanagedSessions)) {
      if (prev!.sectionHashes.unmanagedSessions[sid] === hash) continue;
      const tag = sid in prev!.sectionHashes.unmanagedSessions ? '[更新]' : '[新增]';
      unmanagedDeltaLines.push(`${tag} ${unmanagedSessionLines.get(sid)!}`);
    }
    for (const sid of Object.keys(prev!.sectionHashes.unmanagedSessions)) {
      if (!(sid in live.sectionHashes.unmanagedSessions)) {
        unmanagedDeltaLines.push(`- [已关闭/接管] session=${sid}`);
      }
    }
    if (unmanagedDeltaLines.length) {
      deltaParts.push('### 未接管会话变更', ...unmanagedDeltaLines);
    }

    if (!deltaParts.length) {
      return {
        result: {
          mode: 'unchanged',
          reason: 'no-changes',
          combinedHash: live.combinedHash,
          nowIso: live.nowIso,
          freezeEpoch: this.freezeEpoch,
          userTurnsSinceFullSnapshot: projectedTurns,
          text: '',
          unchanged: true,
        },
        commit: makeCommit('unchanged'),
      };
    }

    const text = [
      `[Autopilot Context · Delta @ ${live.nowIso} | hash=${live.combinedHash}]`,
      ...deltaParts,
      '（其余面板区块未变，沿用前序快照）',
    ].join('\n');

    return {
      result: {
        mode: 'delta',
        reason: 'changed',
        combinedHash: live.combinedHash,
        nowIso: live.nowIso,
        freezeEpoch: this.freezeEpoch,
        userTurnsSinceFullSnapshot: projectedTurns,
        text,
        unchanged: false,
      },
      commit: makeCommit('delta'),
    };
  }

  private formatMemoryDiffBlocks(
    currentFiles: Map<string, string>,
    baselineHashes: Map<string, string>,
  ): string[] {
    const blocks: string[] = [];
    for (const [key, content] of currentFiles.entries()) {
      const h = sha256(content);
      if (baselineHashes.get(key) === h) continue;
      blocks.push(`#### ${key}（已更新）`, content);
    }
    for (const key of baselineHashes.keys()) {
      if (!currentFiles.has(key)) {
        blocks.push(key === 'skill:autopilot-memory' ? '- skill:autopilot-memory 已关闭，停止使用冻结前缀中的该技能。' : `- ${key}（已清空/移除）`);
      }
    }
    return blocks;
  }
}

export { formatWorkspaceLines };
