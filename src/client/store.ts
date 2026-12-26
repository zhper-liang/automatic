import { useSyncExternalStore } from 'react';
import * as api from './api.ts';
import type {
  CatalogData,
  CreateModalMode,
  HeartbeatResult,
  MemoryCandidate,
  MemoryItem,
  MemoryLayer,
  MemoryLibraryState,
  MemoryProposalAction,
  ModelSelectionSpec,
  SchedulesState,
  SnapshotData,
  SnoozeAction,
  TaskView,
  UndoToastState,
  WorkbenchTab,
} from './types.ts';

const WORKSPACE_STORAGE_KEY = 'dsh-autopilot:board-workspace';

function loadSavedWorkspace(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(WORKSPACE_STORAGE_KEY) || 'all';
    }
  } catch {
    // Ignore storage access errors in restricted environments.
  }
  return 'all';
}

export interface ClientStoreState {
  snapshot: SnapshotData | null;
  tasksBySession: ReadonlyMap<string, TaskView>;
  catalog: CatalogData | null;
  catalogError: string | null;
  schedules: SchedulesState;
  memoryLibrary: MemoryLibraryState;
  loading: boolean;
  error: string | null;
  activeTab: WorkbenchTab;
  selectedTaskId: string | null;
  selectedScheduleId: string | null;
  pendingMemoryFile: string | null;
  selectedWorkspace: string;
  searchQuery: string;
  nudging: boolean;
  quickCaptureOpen: boolean;
  createModalOpen: boolean;
  createModalMode: CreateModalMode;
  undoToast: UndoToastState | null;
}

const EMPTY_TASK_MAP: ReadonlyMap<string, TaskView> = new Map();

const INITIAL_STATE: ClientStoreState = {
  snapshot: null,
  tasksBySession: EMPTY_TASK_MAP,
  catalog: null,
  catalogError: null,
  schedules: { available: true, items: [], loading: false, error: null },
  memoryLibrary: { files: [], proposals: [], archivedProposals: [], gitHistory: [], loading: false, error: null },
  loading: true,
  error: null,
  activeTab: 'kanban',
  selectedTaskId: null,
  selectedScheduleId: null,
  pendingMemoryFile: null,
  selectedWorkspace: loadSavedWorkspace(),
  searchQuery: '',
  nudging: false,
  quickCaptureOpen: false,
  createModalOpen: false,
  createModalMode: 'running',
  undoToast: null,
};

function stripUndefinedProps(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export class AutopilotClientStore {
  private state: ClientStoreState = INITIAL_STATE;
  private readonly listeners = new Set<() => void>();
  private eventSource: EventSource | null = null;
  private retryTimer: number | undefined;
  private debounceTimer: number | undefined;
  private undoTimer: number | undefined;
  private undoSeq = 0;
  private retryAttempt = 0;
  private disposed = false;
  private schedulesLoaded = false;
  private memoryHubMounted = 0;
  private lastLocalSnapshotAt = 0;
  private lastLocalMemoryAt = 0;
  private pendingSseFlags = { schedules: false, memory: false };
  private catalogInFlight: Promise<void> | null = null;
  private schedulesInFlight: Promise<void> | null = null;
  private snapshotInFlight: Promise<void> | null = null;
  private memoryInFlight: Promise<void> | null = null;

  getSnapshot = (): ClientStoreState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private setState(patch: Partial<ClientStoreState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        // Isolate individual subscriber errors.
      }
    }
  }

  start(): void {
    this.disposed = false;
    // Startup loads only the lightweight snapshot + SSE stream.
    // Heavy endpoints (/catalog, /schedules, /memory/files with Git) load lazily when their UI opens.
    void this.refreshSnapshot();
    this.connectSse();
  }

  dispose(): void {
    this.disposed = true;
    this.schedulesLoaded = false;
    this.memoryHubMounted = 0;
    this.catalogInFlight = null;
    this.schedulesInFlight = null;
    this.snapshotInFlight = null;
    this.memoryInFlight = null;
    if (this.retryTimer !== undefined) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = undefined;
    }
    if (this.debounceTimer !== undefined) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = undefined;
    }
    if (this.undoTimer !== undefined) {
      window.clearTimeout(this.undoTimer);
      this.undoTimer = undefined;
    }
    if (this.eventSource) {
      try {
        this.eventSource.close();
      } catch {
        // Ignore already-closed EventSource.
      }
      this.eventSource = null;
    }
    this.listeners.clear();
  }

  mountMemoryHub(): () => void {
    this.memoryHubMounted += 1;
    return () => {
      this.memoryHubMounted = Math.max(0, this.memoryHubMounted - 1);
    };
  }

  private scheduleRefresh = (opts?: { schedules?: boolean; memory?: boolean }): void => {
    if (this.disposed) return;
    if (opts?.schedules) this.pendingSseFlags.schedules = true;
    if (opts?.memory) this.pendingSseFlags.memory = true;
    if (this.debounceTimer !== undefined) window.clearTimeout(this.debounceTimer);
    this.debounceTimer = window.setTimeout(() => {
      this.debounceTimer = undefined;
      const flags = { ...this.pendingSseFlags };
      this.pendingSseFlags = { schedules: false, memory: false };
      const now = Date.now();
      if (now - this.lastLocalSnapshotAt > 350) {
        void this.refreshSnapshot();
      }
      if (
        this.state.activeTab === 'automation' ||
        this.state.selectedScheduleId ||
        this.state.selectedTaskId ||
        this.state.createModalOpen ||
        (flags.schedules && this.schedulesLoaded)
      ) {
        void this.refreshSchedules();
      }
      if (flags.memory && this.memoryHubMounted > 0 && now - this.lastLocalMemoryAt > 350) {
        void this.refreshMemoryLibrary();
      }
    }, 200);
  };

  private connectSse(): void {
    if (this.disposed || typeof EventSource !== 'function') return;
    let errCount = 0;
    const { url, crossOrigin } = api.resolveAutopilotEndpoint('/events');
    const source = crossOrigin ? new EventSource(url, { withCredentials: true }) : new EventSource(url);
    this.eventSource = source;

    source.onopen = () => {
      errCount = 0;
      this.retryAttempt = 0;
    };
    source.addEventListener('ready', () => {
      errCount = 0;
      this.retryAttempt = 0;
    });
    source.addEventListener('change', (ev) => {
      errCount = 0;
      let isSched = false;
      let isMem = false;
      try {
        const data = JSON.parse((ev as MessageEvent).data || '{}') as { reason?: string };
        const reason = typeof data.reason === 'string' ? data.reason : '';
        isSched = reason.startsWith('schedule');
        isMem = reason.startsWith('memory') || reason === 'bootstrap' || reason === 'runtime-write';
      } catch {
        isSched = false;
        isMem = false;
      }
      this.scheduleRefresh({ schedules: isSched, memory: isMem });
    });
    source.onerror = () => {
      errCount += 1;
      if (errCount < 4) return;
      try {
        source.close();
      } catch {
        // Ignore close errors.
      }
      this.eventSource = null;
      if (this.disposed || this.retryTimer !== undefined) return;
      const delay = Math.min(5000 * 2 ** this.retryAttempt, 60_000);
      this.retryAttempt += 1;
      this.retryTimer = window.setTimeout(() => {
        this.retryTimer = undefined;
        this.connectSse();
      }, delay);
    };
  }

  async refreshAll(): Promise<void> {
    await Promise.all([
      this.refreshSnapshot(),
      this.refreshCatalog(),
      ...(this.schedulesLoaded || this.state.selectedTaskId || this.state.createModalOpen
        ? [this.refreshSchedules()]
        : []),
      ...(this.state.activeTab === 'memory' ? [this.refreshMemoryLibrary()] : []),
    ]);
  }

  ensureCatalog(cwd?: string): Promise<void> {
    if (this.state.catalog !== null) return Promise.resolve();
    if (!this.catalogInFlight) {
      this.catalogInFlight = this.refreshCatalog(cwd).finally(() => {
        this.catalogInFlight = null;
      });
    }
    return this.catalogInFlight;
  }

  ensureSchedules(): Promise<void> {
    if (this.schedulesLoaded) return Promise.resolve();
    if (!this.schedulesInFlight) {
      this.schedulesInFlight = this.refreshSchedules().finally(() => {
        this.schedulesInFlight = null;
      });
    }
    return this.schedulesInFlight;
  }

  async refreshMemoryLibrary(includeGit = false): Promise<void> {
    if (this.memoryInFlight && !includeGit) return this.memoryInFlight;
    const job = (async () => {
      this.setState({ memoryLibrary: { ...this.state.memoryLibrary, loading: true, error: null } });
      try {
        const data = await api.fetchMemoryFiles(includeGit);
        if (this.disposed) return;
        this.lastLocalMemoryAt = Date.now();
        this.setState({
          memoryLibrary: {
            files: data.files ?? [],
            proposals: data.proposals ?? [],
            archivedProposals: data.archivedProposals ?? [],
            gitHistory: includeGit || (data.gitHistory?.length ?? 0) > 0 ? (data.gitHistory ?? []) : this.state.memoryLibrary.gitHistory,
            audit: data.audit,
            workspaceProfiles: data.workspaceProfiles ?? [],
            loading: false,
            error: null,
          },
        });
      } catch (err) {
        if (this.disposed) return;
        const msg = err instanceof Error ? err.message : String(err);
        this.setState({ memoryLibrary: { ...this.state.memoryLibrary, loading: false, error: msg } });
      }
    })();
    const wrapped = job.finally(() => {
      if (this.memoryInFlight === wrapped) this.memoryInFlight = null;
    });
    this.memoryInFlight = wrapped;
    return wrapped;
  }

  async loadGitHistory(limit = 20): Promise<void> {
    const res = await api.fetchMemoryGitHistory(limit);
    if (this.disposed) return;
    this.setState({
      memoryLibrary: {
        ...this.state.memoryLibrary,
        gitHistory: res.gitHistory ?? [],
      },
    });
  }

  async refreshSchedules(): Promise<void> {
    this.setState({ schedules: { ...this.state.schedules, loading: true, error: null } });
    try {
      const res = await api.fetchSchedules();
      if (this.disposed) return;
      this.schedulesLoaded = true;
      this.setState({
        schedules: { available: res.available !== false, items: res.items ?? [], loading: false, error: null },
      });
    } catch (err) {
      if (this.disposed) return;
      const msg = err instanceof Error ? err.message : String(err);
      const unavailable = /unavailable|501/i.test(msg);
      if (unavailable) this.schedulesLoaded = true;
      this.setState({
        schedules: {
          available: !unavailable,
          items: unavailable ? [] : this.state.schedules.items,
          loading: false,
          error: unavailable ? null : msg,
        },
      });
    }
  }

  async refreshSnapshot(): Promise<void> {
    if (this.snapshotInFlight) return this.snapshotInFlight;
    const job = (async () => {
      try {
        const snapshot = await api.fetchSnapshot();
        if (this.disposed) return;
        this.lastLocalSnapshotAt = Date.now();
        const tasksBySession = new Map<string, TaskView>();
        for (const task of snapshot.tasks) tasksBySession.set(task.sessionId, task);
        this.setState({ snapshot, tasksBySession, loading: false, error: null });
      } catch (err) {
        if (this.disposed) return;
        const msg = err instanceof Error ? err.message : String(err);
        this.setState({ loading: false, error: msg });
      }
    })();
    const wrapped = job.finally(() => {
      if (this.snapshotInFlight === wrapped) this.snapshotInFlight = null;
    });
    this.snapshotInFlight = wrapped;
    return wrapped;
  }

  async refreshCatalog(cwd?: string): Promise<void> {
    try {
      const catalog = await api.fetchCatalog(cwd);
      if (this.disposed) return;
      this.setState({ catalog, catalogError: null });
    } catch (err) {
      if (!this.disposed) this.setState({ catalogError: err instanceof Error ? err.message : String(err) });
    }
  }

  setActiveTab(activeTab: WorkbenchTab): void {
    if (activeTab === 'automation') {
      void this.ensureSchedules();
    }
    this.setState({ activeTab });
  }

  openTaskDrawer(taskId: string | null): void {
    if (taskId) {
      void this.ensureSchedules();
      void this.ensureCatalog();
    }
    this.setState({ selectedTaskId: taskId, ...(taskId ? { selectedScheduleId: null } : {}) });
  }

  openScheduleDrawer(scheduleId: string | null): void {
    if (scheduleId) {
      void this.ensureSchedules();
      void this.ensureCatalog();
    }
    this.setState({ selectedScheduleId: scheduleId, ...(scheduleId ? { selectedTaskId: null } : {}) });
  }

  openMemoryFile(relPath: string): void {
    this.setState({ activeTab: 'memory', pendingMemoryFile: relPath });
  }

  consumePendingMemoryFile(): string | null {
    const file = this.state.pendingMemoryFile;
    if (file !== null) this.setState({ pendingMemoryFile: null });
    return file;
  }

  setSelectedWorkspace(selectedWorkspace: string): void {
    const clean = selectedWorkspace || 'all';
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(WORKSPACE_STORAGE_KEY, clean);
      }
    } catch {
      // Ignore storage write errors.
    }
    this.setState({ selectedWorkspace: clean });
  }

  setSearchQuery(searchQuery: string): void {
    this.setState({ searchQuery });
  }

  setQuickCaptureOpen(quickCaptureOpen: boolean): void {
    this.setState({ quickCaptureOpen });
  }

  setCreateModalOpen(createModalOpen: boolean, initialMode?: CreateModalMode): void {
    if (createModalOpen) {
      void this.ensureCatalog(this.state.snapshot?.settings.defaultCwd ?? this.state.snapshot?.defaultCwd);
      void this.ensureSchedules();
    }
    this.setState({
      createModalOpen,
      ...(initialMode ? { createModalMode: initialMode } : createModalOpen ? { createModalMode: 'running' } : {}),
    });
  }

  showUndoToast(message: string, onUndo: () => Promise<void>): void {
    if (this.undoTimer !== undefined) window.clearTimeout(this.undoTimer);
    const id = ++this.undoSeq;
    this.setState({ undoToast: { id, message, onUndo } });
    this.undoTimer = window.setTimeout(() => {
      this.undoTimer = undefined;
      if (this.state.undoToast?.id === id) {
        this.setState({ undoToast: null });
      }
    }, 5000);
  }

  dismissUndoToast(): void {
    if (this.undoTimer !== undefined) {
      window.clearTimeout(this.undoTimer);
      this.undoTimer = undefined;
    }
    this.setState({ undoToast: null });
  }

  async triggerUndo(): Promise<void> {
    const toast = this.state.undoToast;
    if (!toast || toast.busy) return;
    if (this.undoTimer !== undefined) {
      window.clearTimeout(this.undoTimer);
      this.undoTimer = undefined;
    }
    this.setState({ undoToast: { ...toast, busy: true } });
    try {
      await toast.onUndo();
    } finally {
      this.setState({ undoToast: null });
    }
  }

  /* ------------------------------ Mutations ------------------------------- */

  async sendMasterMessage(text: string): Promise<void> {
    await api.sendMasterMessage(text, 'steer');
    await this.refreshSnapshot();
  }

  async patchSettings(patch: Record<string, unknown>): Promise<void> {
    const prevSnapshot = this.state.snapshot;
    if (prevSnapshot) {
      const optimistic = { ...prevSnapshot.settings } as Record<string, unknown>;
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === undefined) delete optimistic[k];
        else optimistic[k] = v;
      }
      this.setState({
        snapshot: { ...prevSnapshot, settings: optimistic as unknown as SnapshotData['settings'] },
      });
    }
    try {
      const { settings } = await api.patchSettings(patch);
      this.lastLocalSnapshotAt = Date.now();
      const latest = this.state.snapshot;
      if (latest) {
        this.setState({ snapshot: { ...latest, settings } });
      } else {
        await this.refreshSnapshot();
      }
    } catch (error) {
      if (prevSnapshot) this.setState({ snapshot: prevSnapshot });
      throw error;
    }
  }

  async createTask(payload: {
    title: string;
    prompt?: string;
    description?: string;
    cwd?: string;
    priority?: number;
    model?: ModelSelectionSpec;
    reasoningEffort?: string;
    skills?: string[];
    startMode?: 'running' | 'later' | 'triage';
    deadline?: string;
    nextNudgeAt?: string;
    snoozeAction?: SnoozeAction;
    schedule?: {
      mode: 'once' | 'recurring';
      summary?: string;
      nextRunAt?: string;
      paused?: boolean;
      timing?: Record<string, unknown>;
    };
  }): Promise<TaskView> {
    const { task } = await api.createTask(payload);
    await Promise.all([this.refreshSnapshot(), payload.schedule?.timing ? this.refreshSchedules() : Promise.resolve()]);
    return task;
  }

  async updateTask(id: string, patch: Record<string, unknown>): Promise<TaskView> {
    const { task } = await api.updateTask(id, patch);
    await this.refreshSnapshot();
    return task;
  }

  async deleteTask(id: string): Promise<void> {
    await api.deleteTask(id);
    if (this.state.selectedTaskId === id) {
      this.setState({ selectedTaskId: null });
    }
    await this.refreshSnapshot();
  }

  async completeTaskWithUndo(task: TaskView, forceArchive = false): Promise<void> {
    const prev = stripUndefinedProps({
      status: task.status,
      attention: task.attention,
      attentionReason: task.attentionReason,
      ask: task.ask,
      options: task.options,
      lastError: task.lastError,
      snoozedUntil: task.snoozedUntil,
      summary: task.summary,
    });
    const { task: next } = await api.completeTask(task.id, forceArchive);
    await this.refreshSnapshot();
    const isRecurringAck = !forceArchive && task.schedule?.mode === 'recurring' && !task.schedule.paused && next.column === 'later';
    const toastMsg = isRecurringAck
      ? `已阅本次结果，「${task.title}」已回到排期等待下次触发`
      : `已完成「${task.title}」`;
    this.showUndoToast(toastMsg, async () => {
      await api.reopenTask(task.id, prev);
      await this.refreshSnapshot();
    });
  }

  async snoozeTaskWithUndo(
    task: TaskView,
    untilIso: string,
    label: string,
    action: SnoozeAction = 'notify',
  ): Promise<void> {
    const prev = stripUndefinedProps({
      status: task.status,
      attention: task.attention,
      attentionReason: task.attentionReason,
      ask: task.ask,
      options: task.options,
      lastError: task.lastError,
      snoozedUntil: task.snoozedUntil,
      snoozeAction: task.snoozeAction,
      summary: task.summary,
    });
    await api.snoozeTask(task.id, untilIso, action);
    await this.refreshSnapshot();
    const suffix = action === 'wake_worker' ? '（到点自动执行）' : '（到点浮回看板）';
    this.showUndoToast(`已将「${task.title}」推迟至 ${label}${suffix}`, async () => {
      await api.reopenTask(task.id, prev);
      await this.refreshSnapshot();
    });
  }

  async nudgeNow(): Promise<HeartbeatResult> {
    this.setState({ nudging: true });
    try {
      const { result } = await api.nudgeHeartbeat();
      await this.refreshSnapshot();
      return result;
    } finally {
      this.setState({ nudging: false });
    }
  }

  async triageAssistTask(task: TaskView, mode: 'specify' | 'decompose'): Promise<void> {
    const baseInfo = [
      `任务 ID：${task.id}`,
      `标题：${task.title}`,
      task.description ? `现有描述：${task.description}` : task.summary ? `现有说明：${task.summary}` : '',
      task.cwd ? `当前目录：${task.cwd}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const prompt =
      mode === 'specify'
        ? `请帮我细化分诊卡片（Specify）：\n${baseInfo}\n\n请补充清晰的目标、实施路径和验收标准，并用 autopilot_task_update 更新该任务的 description 和 summary（暂保持 triage 状态或询问我是否启动）。`
        : `请帮我拆解分诊卡片（Decompose）：\n${baseInfo}\n\n请将该想法拆成 2～4 个可执行子任务（合理挑选对应工作区 cwd），并通过 autopilot_task_create 创建（startMode="later" 或直接说明计划供我确认）。`;

    await this.sendMasterMessage(prompt);
  }

  async wakeTaskNow(taskId: string): Promise<void> {
    await api.wakeTask(taskId);
    await this.refreshSnapshot();
  }

  async pickTaskOption(taskId: string, option: string): Promise<void> {
    await api.answerTaskOption(taskId, option);
    await this.refreshSnapshot();
  }

  async replyToTask(taskId: string, text: string): Promise<void> {
    await api.replyTask(taskId, text, 'queue');
    await this.refreshSnapshot();
  }

  async retryTask(taskId: string): Promise<void> {
    await api.retryTask(taskId);
    await this.refreshSnapshot();
  }

  /* --------------------------- Memory Hub Actions ------------------------- */

  async proposeMemoryCandidate(payload: {
    content: string;
    source?: string;
    suggestedLayer?: MemoryLayer;
    suggestedProject?: string;
  }): Promise<void> {
    await api.proposeMemoryCandidate(payload);
    await this.refreshSnapshot();
  }

  async promoteMemoryCandidate(
    candidateId: string,
    target: { layer: MemoryLayer; projectCwd?: string; content?: string },
  ): Promise<void> {
    const res = await api.promoteMemoryCandidate(candidateId, target);
    await this.refreshSnapshot();
    const label = target.layer === 'master' ? '主管层' : target.layer === 'all-projects' ? '所有项目层' : '项目层';
    this.showUndoToast(`已归入「${label}」正式记忆`, async () => {
      await api.demoteFormalMemory(res.item.id, { layer: target.layer, projectCwd: target.projectCwd });
      await this.refreshSnapshot();
    });
  }

  async dropMemoryCandidate(cand: MemoryCandidate): Promise<void> {
    await api.dropMemoryCandidate(cand.id);
    await this.refreshSnapshot();
    this.showUndoToast('已丢弃该条记忆候选', async () => {
      await api.proposeMemoryCandidate({
        content: cand.content,
        source: cand.source,
        suggestedLayer: cand.suggestedLayer,
        suggestedProject: cand.suggestedProject,
      });
      await this.refreshSnapshot();
    });
  }

  async addFormalMemory(payload: { layer: MemoryLayer; projectCwd?: string; content: string }): Promise<void> {
    await api.addFormalMemory(payload);
    await this.refreshSnapshot();
  }

  async updateFormalMemory(
    id: string,
    payload: { layer: MemoryLayer; projectCwd?: string; content: string },
  ): Promise<void> {
    await api.updateFormalMemory(id, payload);
    await this.refreshSnapshot();
  }

  async deleteFormalMemoryWithUndo(item: MemoryItem, layer: MemoryLayer, projectCwd?: string): Promise<void> {
    await api.deleteFormalMemory(item.id, { layer, projectCwd });
    await this.refreshSnapshot();
    this.showUndoToast('已删除一条正式记忆', async () => {
      await api.addFormalMemory({ layer, projectCwd, content: item.content });
      await this.refreshSnapshot();
    });
  }

  async demoteFormalMemoryWithUndo(item: MemoryItem, layer: MemoryLayer, projectCwd?: string): Promise<void> {
    const res = await api.demoteFormalMemory(item.id, { layer, projectCwd });
    await this.refreshSnapshot();
    this.showUndoToast('已将正式记忆退回候选区', async () => {
      await api.promoteMemoryCandidate(res.candidate.id, { layer, projectCwd });
      await this.refreshSnapshot();
    });
  }

  async saveMemoryMarkdown(path: string, content: string, message?: string, createOnly = false) {
    const saved = await api.saveMemoryFile(path, content, message, createOnly);
    const keepGit = this.state.memoryLibrary.gitHistory.length > 0;
    await Promise.all([this.refreshMemoryLibrary(keepGit), this.refreshSnapshot()]);
    return saved;
  }

  async approveProposal(
    id: string,
    overrides?: { target?: string; section?: string; action?: MemoryProposalAction; content?: string },
  ) {
    const res = await api.approveMemoryProposal(id, overrides);
    const keepGit = this.state.memoryLibrary.gitHistory.length > 0;
    await Promise.all([this.refreshMemoryLibrary(keepGit), this.refreshSnapshot()]);
    return res;
  }

  async rejectProposal(id: string) {
    const res = await api.rejectMemoryProposal(id);
    await Promise.all([this.refreshMemoryLibrary(), this.refreshSnapshot()]);
    return res;
  }

  async tidyMemoryLibrary() {
    const res = await api.tidyMemories();
    await Promise.all([this.refreshMemoryLibrary(), this.refreshSnapshot()]);
    return res.result;
  }

  async distillMemoryNow() {
    const res = await api.distillMemoriesNow();
    await Promise.all([this.refreshMemoryLibrary(), this.refreshSnapshot()]);
    return res;
  }

  async revertLongTermDirty() {
    const res = await api.revertLongTermDirty();
    await Promise.all([this.refreshMemoryLibrary(), this.refreshSnapshot()]);
    return res.audit;
  }

  async commitLongTermDirty(message?: string) {
    const res = await api.commitLongTermDirty(message);
    await Promise.all([this.refreshMemoryLibrary(), this.refreshSnapshot()]);
    return res;
  }

  async requestWorkspaceProfile(cwd: string, title?: string) {
    const res = await api.requestWorkspaceProfile({ cwd, title });
    await Promise.all([this.refreshMemoryLibrary(), this.refreshSnapshot()]);
    return res;
  }

  /* --------------------------- Schedule Actions --------------------------- */

  private async refreshScheduleViews(): Promise<void> {
    await Promise.all([
      this.refreshSnapshot(),
      ...(this.schedulesLoaded ? [this.refreshSchedules()] : []),
    ]);
  }

  async createSchedule(payload: Record<string, unknown>): Promise<void> {
    await api.createSchedule(payload);
    await this.refreshScheduleViews();
  }

  async toggleScheduleActive(id: string, active: boolean, expectedUpdatedAt?: string): Promise<void> {
    await api.updateSchedule(id, {
      patch: { active },
      ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
    });
    await this.refreshScheduleViews();
  }

  async updateSchedule(id: string, payload: Record<string, unknown>): Promise<void> {
    await api.updateSchedule(id, payload);
    await this.refreshScheduleViews();
  }

  async deleteSchedule(id: string, expectedUpdatedAt?: string): Promise<void> {
    await api.deleteSchedule(id, expectedUpdatedAt);
    if (this.state.selectedScheduleId === id) {
      this.setState({ selectedScheduleId: null });
    }
    await this.refreshScheduleViews();
  }

  async deleteInactiveSchedules(): Promise<void> {
    await api.deleteInactiveSchedules();
    await this.refreshScheduleViews();
  }

  async runScheduleNow(id: string): Promise<void> {
    await api.runSchedule(id);
    await this.refreshScheduleViews();
  }

  async adoptSchedule(id: string): Promise<TaskView> {
    const { task } = await api.adoptSchedule(id);
    await this.refreshScheduleViews();
    this.setState({ selectedScheduleId: null, selectedTaskId: task.id });
    return task;
  }
}

export const clientStore = new AutopilotClientStore();

export function useAutopilotStore<Selected>(selector: (state: ClientStoreState) => Selected): Selected {
  return useSyncExternalStore(
    clientStore.subscribe,
    () => selector(clientStore.getSnapshot()),
    () => selector(INITIAL_STATE),
  );
}
