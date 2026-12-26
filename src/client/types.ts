import type { NativeSchedule } from '../schedule.ts';
export type KanbanColumn = 'triage' | 'later' | 'running' | 'needs_you' | 'done';

export type TaskStatus = 'triage' | 'active' | 'waiting_user' | 'done' | 'paused';

export type TaskAttentionReason = 'completed' | 'blocked' | 'error' | 'followup';

export type SnoozeAction = 'notify' | 'wake_worker';

export interface TaskScheduleBinding {
  scheduleId?: string;
  mode: 'once' | 'recurring';
  summary?: string;
  nextRunAt?: string;
  paused?: boolean;
  executionActive?: boolean;
}

export interface ModelSelectionSpec {
  provider: string;
  model: string;
  reasoningEffort?: string;
}

export interface TaskView {
  id: string;
  title: string;
  sessionId: string;
  cwd: string;
  status: TaskStatus;
  description?: string;
  deadline?: string;
  nextNudgeAt?: string;
  lastNudgedAt?: string;
  summary: string;
  attention?: boolean;
  attentionReason?: TaskAttentionReason;
  ask?: string;
  options?: string[];
  deliverables?: string[];
  priority?: number;
  model?: ModelSelectionSpec;
  skills?: string[];
  lastError?: string;
  snoozedUntil?: string;
  snoozeAction?: SnoozeAction;
  schedule?: TaskScheduleBinding;
  createdAt: string;
  updatedAt: string;
  running: boolean;
  column: KanbanColumn;
}

export interface AutopilotSettings {
  masterModel?: ModelSelectionSpec;
  workerDefaultModel?: ModelSelectionSpec;
  triageModel?: ModelSelectionSpec;
  memoryModel?: ModelSelectionSpec;
  triageEnabled?: boolean;
  defaultCwd?: string;
  autoSelectWorkspace?: boolean;
  memorySkillEnabled?: boolean;
  enabledSkills?: string[];
  wakeMasterOnWorkerDone: boolean;
}

export interface WorkspaceSummary {
  id: string;
  path: string;
  title?: string;
  profileHint?: string;
  boardSummary?: string;
}

export interface TranscriptTurn {
  role: string;
  text: string;
}

export interface HeartbeatResult {
  skipped?: 'quiet-hours' | 'nothing-due';
  nudgedTaskIds: string[];
  wokenSnoozedIds: string[];
  wokenWorkerIds: string[];
  skippedBusyIds: string[];
  firedScheduleIds: string[];
  drainedEvents: number;
  phoneNotified: boolean;
}

export type MemoryLayer = 'master' | 'all-projects' | 'project';

export interface MemoryItem {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryCandidate {
  id: string;
  content: string;
  source: string;
  suggestedLayer: MemoryLayer;
  suggestedProject?: string;
  createdAt: string;
}

export interface FormalMemorySnapshot {
  master: MemoryItem[];
  allProjects: MemoryItem[];
  projects: Array<{ key: string; cwd: string; items: MemoryItem[] }>;
}

export interface MemoryFileEntry {
  relPath: string;
  absPath: string;
  track: 'long_term' | 'runtime';
  scope: 'global' | 'workspace' | 'orchestrator';
  workspaceId?: string;
  title: string;
  summary: string;
  headings?: string[];
  tags?: string[];
  lineCount: number;
  charCount: number;
  updatedAt: string;
}

export interface MemoryGitCommit {
  hash: string;
  date: string;
  message: string;
}

export type MemoryProposalAction = 'append' | 'replace_section' | 'new_file';

export interface MemoryProposalCard {
  candidateId: string;
  sourceSession: string;
  suggestedTarget: string;
  suggestedSection?: string;
  action: MemoryProposalAction;
  status: 'pending' | 'approved' | 'rejected';
  content: string;
  evidence?: string;
  filePath: string;
  createdAt: string;
}

export interface MemorySearchHit {
  relPath: string;
  track: 'long_term' | 'runtime';
  workspaceId?: string;
  title: string;
  matchedHeading?: string;
  score: number;
  snippet: string;
  updatedAt?: string;
}

export interface MemoryTidyReport {
  deduplicatedCandidates: number;
  scannedFiles: number;
  exactDuplicates: number;
  similarDuplicates: number;
  alreadyInTarget: number;
  runtimeWarnings: string[];
}

export interface WorkspaceBootstrapStatus {
  cwd: string;
  title?: string;
  wsKey: string;
  profileRelPath: string;
  boardReady: boolean;
  scratchpadReady: boolean;
  rulesReady: boolean;
  rulesFilled: boolean;
  profileFileReady: boolean;
  profileReady: boolean;
  pendingProfileProposal?: boolean;
}

export interface BootstrapStatus {
  masterReady: boolean;
  workspaces: WorkspaceBootstrapStatus[];
}

export interface ScheduleDeliveryRecord {
  messageId?: string;
  id?: string;
  scheduledAt?: string;
  deliveredAt?: string;
  finishedAt?: string;
  status?: string;
  targetSessionId?: string;
  trigger?: string;
  error?: string;
  summary?: string;
  prompt?: string;
}

export interface ScheduleDeliveryHistoryResult {
  id?: string;
  records?: ScheduleDeliveryRecord[];
  items?: ScheduleDeliveryRecord[];
  nextBefore?: string;
  earlierRecordsUnavailable?: boolean;
  earlierRecordsPruned?: boolean;
  retention?: { days?: number; maxRecords?: number; records?: number };
}

export interface MemoryContextPreview {
  role: 'master' | 'worker';
  sections: Array<{ title: string; content: string }>;
  estimatedTokens: number;
}

export interface LongTermDirtyFile {
  status: 'modified' | 'added' | 'deleted' | 'untracked';
  relPath: string;
}

export interface LongTermAuditResult {
  clean: boolean;
  dirtyFiles: LongTermDirtyFile[];
  diffPreview?: string;
  checkedAt: string;
}

export interface WorkspaceProfileStatus {
  id: string;
  path: string;
  title?: string;
  wsKey: string;
  profileRelPath: string;
  hasProfile: boolean;
  hasTemplate?: boolean;
  updatedAt?: string;
}

export interface MemoryLibraryState {
  files: MemoryFileEntry[];
  proposals: MemoryProposalCard[];
  archivedProposals: MemoryProposalCard[];
  gitHistory: MemoryGitCommit[];
  audit?: LongTermAuditResult;
  workspaceProfiles?: WorkspaceProfileStatus[];
  loading: boolean;
  error: string | null;
}

export interface MasterTelemetrySummary {
  promptEvals: number;
  promptMutations: number;
  staticMutations: number;
  dynamicMutations: number;
  runsObserved: number;
  maxEvalsPerRun: number;
  usageSamples: number;
  totalCacheHitTokens: number;
  totalCacheMissTokens: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  cacheHitRate?: number;
  triageRuns?: number;
  triageNoActionCount?: number;
  triageEscalatedCount?: number;
  triageErrors?: number;
  lastEvalAt?: string;
  lastUsageAt?: string;
}

export interface SnapshotData {
  masterSessionId: string;
  masterCwd?: string;
  defaultCwd: string;
  workspaces?: WorkspaceSummary[];
  tasks: TaskView[];
  nativeSchedules: NativeSchedule[];
  settings: AutopilotSettings;
  telemetry?: MasterTelemetrySummary;
  memory: {
    candidates: MemoryCandidate[];
    formal: FormalMemorySnapshot;
    pendingProposalsCount?: number;
  };
}

export interface CatalogModelItem {
  id: string;
  name: string;
  description?: string;
  reasoning?: {
    supportedEfforts?: readonly string[];
    efforts?: readonly string[];
  };
}

export interface CatalogData {
  models: {
    default?: ModelSelectionSpec;
    groups?: Array<{
      id: string;
      name: string;
      models: CatalogModelItem[];
    }>;
  } | null;
  workspaces: Array<{ id: string; path?: string; title?: string }>;
  skills: Array<{ name: string; description: string; source?: string }>;
}

export interface NativePendingItem {
  sessionId: string;
  title: string;
  cwd?: string;
  kind: string;
  key: string;
}

export type WorkbenchTab = 'kanban' | 'automation' | 'memory';

export type CreateModalMode = 'running' | 'triage' | 'once' | 'recurring';

export interface UndoToastState {
  id: number;
  message: string;
  busy?: boolean;
  onUndo: () => Promise<void>;
}

export type ScheduleCatalogItem = NativeSchedule & {
  isMasterTarget?: boolean;
  cwd?: string;
  linkedTaskId?: string;
  linkedTaskTitle?: string;
};

export interface SchedulesState {
  available: boolean;
  items: ScheduleCatalogItem[];
  loading: boolean;
  error: string | null;
}

/* -------------------------------------------------------------------------- */
/* Minimal DSH browser plugin host contracts                                  */
/* -------------------------------------------------------------------------- */

export interface DshSessionSummaryLike {
  id: string;
  title?: string;
  displayTitle?: string;
  cwd?: string;
  running?: boolean;
}

export interface DshSessionListStateLike {
  ids?: string[];
  byId?: Record<string, DshSessionSummaryLike>;
}

export interface DshSessionUiStatusLike {
  running?: boolean;
  pendingInteraction?: {
    key: string;
    kind: string;
    sessionId: string;
  };
  completionUnread?: boolean;
}

export type DshUseSessionsHook = <Selected = DshSessionListStateLike>(
  selector?: (state: DshSessionListStateLike) => Selected,
) => Selected;

export type DshUseSessionStatusHook = <Selected = ReadonlyMap<string, DshSessionUiStatusLike>>(
  selector?: (map: ReadonlyMap<string, DshSessionUiStatusLike>) => Selected,
) => Selected;

export interface DshGlobalSlotProps {
  useSessions?: DshUseSessionsHook;
  useSessionStatus?: DshUseSessionStatusHook;
}

export interface DshSettingsSectionProps {
  close?: () => void;
}

export interface DshTransportGlobal {
  ownsHost?: boolean;
  streamBaseUrl?: string;
}

export interface DshClientContext {
  slots: {
    inject(slotName: string, factory: () => () => void): () => void;
    register(
      options: {
        name: string;
        id?: string;
        key?: string;
        order?: number;
        locale?: string;
        label?: () => string;
      },
      component: unknown,
    ): () => void;
  };
  locale?: {
    register(ns: string, dicts: Record<string, Record<string, string>>): () => void;
    bind(ns: string): (key: string) => string;
  };
  layout?: {
    selectPanel(panelId: string | null): void;
  };
  uiWorkspace?: {
    openSession(sessionId: string): void;
  };
  sidebarRightTabs?: {
    register(def: {
      id: string;
      kind: string;
      multiple?: boolean;
      keepMounted?: boolean;
      priority?: 'extension' | 'builtin' | 'fallback';
      title: (address: string) => string;
      guide?: Array<{ id: string; order: number; title: () => string; description?: () => string }>;
    }): () => void;
  };
  sidebarRight?: {
    mounted?: {
      getSnapshot(): string | undefined;
      subscribe(listener: () => void): () => void;
    };
    tabsIn?(sessionId: string): Array<{ id: string; kind?: string }>;
    openTab(kind: string, options?: { params?: Record<string, unknown> }): void;
  };
  inject(deps: readonly string[], callback: (scoped: DshClientContext) => void): () => void;
  get?(name: string): unknown;
  effect(execute: () => (() => void) | void, label?: string): () => void;
}
