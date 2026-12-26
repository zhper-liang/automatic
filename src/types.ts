import type { NativeSchedule } from './schedule.ts';
import type { IncomingMessage, ServerResponse } from 'node:http';

/** Core domain types and minimal DSH (Cordis) runtime contracts. */

export type TaskStatus = 'triage' | 'active' | 'waiting_user' | 'done' | 'paused';

export type KanbanColumn = 'triage' | 'later' | 'running' | 'needs_you' | 'done';

export type TaskAttentionReason = 'completed' | 'blocked' | 'error' | 'followup';

export type SnoozeAction = 'notify' | 'wake_worker';

export interface TaskScheduleBinding {
  /** Bound DSH native dsh-schedule ID when backed by native scheduler. */
  scheduleId?: string;
  /** 'once' executes/reminds once when due; 'recurring' loops back to 'later' after user acknowledgement. */
  mode: 'once' | 'recurring';
  /** Human-readable schedule summary, e.g. "每天 09:00" or "Cron: 0 9 * * 1-5". */
  summary?: string;
  /** Optional next scheduled run timestamp (ISO-8601). */
  nextRunAt?: string;
  /** True when the recurring schedule is paused. */
  paused?: boolean;
  executionActive?: boolean;
}

export interface ModelSelectionSpec {
  provider: string;
  model: string;
  reasoningEffort?: string;
}

export interface Task {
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
}

/** Task merged with transient live agent runtime status (never persisted as `running`). */
export interface TaskView extends Task {
  running: boolean;
  column: KanbanColumn;
}

export interface AutopilotSettings {
  masterModel?: ModelSelectionSpec;
  workerDefaultModel?: ModelSelectionSpec;
  /** Optional cheap model used by ephemeral heartbeat/inbox triage sessions. */
  triageModel?: ModelSelectionSpec;
  /** Optional model used for memory distillation ("立即提炼") and workspace profile.md generation. */
  memoryModel?: ModelSelectionSpec;
  /** When true (default), heartbeat/inbox batches route through an ephemeral triage session so NO_ACTION never pollutes Master history. */
  triageEnabled?: boolean;
  defaultCwd?: string;
  /** When true (default), Orchestrator selects the best matching workspace from registered workspaces. */
  autoSelectWorkspace?: boolean;
  enabledSkills?: string[];
  memorySkillEnabled?: boolean;
  /** Per-session cooldown in minutes between interactive memory proposals (default 600 = 10h; 0 disables). */
  memoryProposalCooldownMinutes?: number;
  wakeMasterOnWorkerDone: boolean;
}

export interface WorkspaceSummary {
  id: string;
  path: string;
  title?: string;
  /** Compact 1-line project positioning extracted from long_term/workspaces/<ws>/profile.md. */
  profileHint?: string;
  boardSummary?: string;
}

export interface UnmanagedSessionSummary {
  sessionId: string;
  title?: string;
  cwd?: string;
  status: string;
  managed: false;
}

export interface CompiledMasterContext {
  /** Layer 1: Static prefix strictly free of timestamps or dynamic runtime state (KV-Cache friendly). */
  staticPrefix: string;
  /** Layer 2: Compiled runtime dashboard (current time, triggers, workspaces, tasks, pending memory count). */
  dynamicDashboard: string;
  /** Combined prompt section injected into the Master session. */
  fullPrompt: string;
}

export interface PromptEvalSample {
  at: string;
  runId: number;
  evalInRun: number;
  promptHash: string;
  staticHash: string;
  dynamicHash: string;
  promptChars: number;
  changed: boolean;
  staticChanged: boolean;
  dynamicChanged: boolean;
}

export interface UsageCacheSample {
  key: string;
  at: string;
  seq?: number;
  turn?: number;
  step?: number;
  provider?: string;
  model?: string;
  cacheHitTokens: number;
  cacheMissTokens: number;
  cacheWriteTokens?: number;
  inputTokens: number;
  outputTokens: number;
  hitRate: number;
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
  /** Ratio in [0, 1] when provider cache token fields are observed; omitted otherwise. */
  cacheHitRate?: number;
  triageRuns?: number;
  triageNoActionCount?: number;
  triageEscalatedCount?: number;
  triageErrors?: number;
  lastEvalAt?: string;
  lastUsageAt?: string;
}

export interface TriageVerdict {
  verdict: 'NO_ACTION' | 'ESCALATE';
  summary?: string;
  suggestedAction?: string;
  urgent?: boolean;
}

export interface MasterTelemetrySnapshot {
  updatedAt: string;
  summary: MasterTelemetrySummary;
  observedEventTypes: string[];
  observedAssistantDataKeys: string[];
  observedAssistantMessageKeys: string[];
  observedUsageKeys: string[];
  compactionEventsObserved: number;
  recentPromptEvals: PromptEvalSample[];
  recentUsageSamples: UsageCacheSample[];
}

export interface MasterContextSyncConfig {
  /** Trigger a Full Snapshot after this many real user turns (default 10). */
  fullSnapshotEveryTurns?: number;
  /** Trigger a Full Snapshot after this many minutes elapsed since last full snapshot (default 90). */
  fullSnapshotMaxAgeMinutes?: number;
  /** Max characters injected for runtime/orchestrator/dispatch_state.md (default 2400). */
  dispatchStateMaxChars?: number;
  /** Max characters injected per active workspace board.md (default 1600). */
  boardMaxCharsPerWorkspace?: number;
}

export interface MasterContextSyncResult {
  mode: 'full' | 'delta' | 'unchanged';
  reason: string;
  combinedHash: string;
  nowIso: string;
  freezeEpoch: number;
  userTurnsSinceFullSnapshot: number;
  text: string;
  unchanged: boolean;
}

export type InboxEventKind = 'worker-report' | 'followup' | 'schedule' | 'external';

export interface InboxEvent {
  id: string;
  dedupeKey: string;
  kind: InboxEventKind;
  title: string;
  body: string;
  taskId?: string;
  sessionId?: string;
  status: 'pending' | 'done';
  createdAt: string;
  processedAt?: string;
}

export interface ScheduleRule {
  id: string;
  name: string;
  /** Local 24h time in HH:MM, e.g. "08:30". */
  time: string;
  /** Optional days of week (0=Sun ... 6=Sat). Defaults to every day. */
  daysOfWeek?: number[];
  /** Instruction delivered to Master when this standing schedule fires. */
  prompt: string;
  enabled?: boolean;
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

export interface ProjectMemoryGroup {
  key: string;
  cwd: string;
  items: MemoryItem[];
}

export interface FormalMemorySnapshot {
  master: MemoryItem[];
  allProjects: MemoryItem[];
  projects: ProjectMemoryGroup[];
}

export interface MemoryNote {
  slug: string;
  title: string;
  path: string;
  content: string;
  updatedAt: string;
}

export interface MemorySearchHit {
  slug: string;
  title: string;
  path: string;
  score: number;
  snippet: string;
  layer?: MemoryLayer;
  projectCwd?: string;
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

export type RuntimeWriteMode = 'overwrite' | 'append' | 'replace_section';

export interface MemoryFindHit {
  relPath: string;
  absPath?: string;
  track: 'long_term' | 'runtime';
  scope: 'global' | 'workspace' | 'orchestrator';
  workspaceId?: string;
  title: string;
  matchedHeading?: string;
  score: number;
  snippet: string;
  updatedAt?: string;
}

export interface MemoryFindResult {
  mode: 'index' | 'search';
  totalScanned: number;
  entries?: MemoryFileEntry[];
  hits?: MemoryFindHit[];
}

export interface MemoryGitCommit {
  hash: string;
  date: string;
  message: string;
}

export type MemoryProposalAction = 'append' | 'replace_section' | 'new_file';

export interface MemoryProposalCard {
  candidateId: string;
  suggestedProject?: string;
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

export interface BoardMetadata {
  workspaceId: string;
  status: string;
  priority: string;
  waitingOn: 'user' | 'sub_session' | 'external' | 'none';
  nextCheckAt?: string;
  lastNotifiedAt?: string;
  activeSessions?: string[];
  taskCounts?: {
    running: number;
    needsYou: number;
    triage: number;
    later: number;
  };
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
  readonly messageId?: string;
  readonly id?: string;
  readonly scheduledAt?: string;
  readonly deliveredAt?: string;
  readonly finishedAt?: string;
  readonly status?: string;
  readonly targetSessionId?: string;
  readonly trigger?: string;
  readonly error?: string;
  readonly summary?: string;
  readonly prompt?: string;
  readonly [key: string]: unknown;
}

export interface ScheduleDeliveryHistoryResult {
  readonly id?: string;
  readonly records?: readonly ScheduleDeliveryRecord[];
  readonly items?: readonly ScheduleDeliveryRecord[];
  readonly nextBefore?: string;
  readonly earlierRecordsUnavailable?: boolean;
  readonly earlierRecordsPruned?: boolean;
  readonly retention?: { readonly days?: number; readonly maxRecords?: number; readonly records?: number };
  readonly [key: string]: unknown;
}

export interface MemoryTidyResult {
  deduplicatedCandidates: number;
  exactDuplicates: number;
  similarDuplicates: number;
  alreadyInTarget: number;
  runtimeWarnings: string[];
  scannedFiles: number;
}

export interface QuietHoursConfig {
  /** HH:MM in 24h local time, e.g. "23:00" */
  start: string;
  /** HH:MM in 24h local time, e.g. "08:30" */
  end: string;
}

export type NotifyProvider = 'bark' | 'ntfy' | 'feishu' | 'generic';

export interface NotifyConfig {
  provider: NotifyProvider;
  url: string;
  token?: string;
  /** Base URL of your DSH Web UI for deep-linking notifications to a session. */
  webBaseUrl?: string;
}

export interface MemoryDistillerConfig {
  enabled: boolean;
  baseUrl?: string;
  apiKey?: string;
  apiKeyEnv?: string;
  model?: string;
  /** Custom distiller function (useful for tests or reusing an in-process model). */
  distill?: (input: {
    taskTitle: string;
    transcript: string;
    currentProfile: string;
  }) => Promise<DistilledMemory | null>;
}

export interface DistilledMemory {
  /** Optional incremental bullet points to propose for user-review in candidates. */
  profileAdditions?: string[];
  /** Optional topic notes to propose for user-review in candidates. */
  notes?: Array<{ topic: string; content: string; layer?: MemoryLayer }>;
}

export interface AutopilotConfig {
  stateDir: string;
  masterSessionId?: string;
  masterTitle?: string;
  /** Optional dedicated workspace directory for Master session (defaults to `stateDir`, i.e. `~/.dsh/autopilot`). */
  masterCwd?: string;
  defaultCwd?: string;
  heartbeatMinutes?: number;
  defaultNudgeCooldownMinutes?: number;
  quietHours?: QuietHoursConfig;
  /** Standing schedules (e.g. morning brief, Friday wrap-up). */
  schedules?: ScheduleRule[];
  notify?: NotifyConfig;
  /**
   * Follows Anthropic's "Start Quiet" principle by default (false):
   * Heartbeat wakes Master silently, and Master decides whether to call `autopilot_notify_user`.
   * Set true only if you want every due follow-up to force a phone push automatically.
   */
  forcePhonePushOnFollowup?: boolean;
  /**
   * Whether completing a worker turn wakes Master via EventInbox.
   * Defaults to false in v0.3: results surface directly on the Kanban UI without extra Master tokens.
   */
  wakeMasterOnWorkerDone?: boolean;
  memoryDistiller?: MemoryDistillerConfig;
  /** KV-safe Master context snapshot/delta thresholds. */
  contextSync?: MasterContextSyncConfig;
  /** Optional cheap model for ephemeral heartbeat/inbox triage sessions (can also be set in settings.json). */
  triageModel?: ModelSelectionSpec;
  /** Optional model for memory distillation & workspace profile generation (can also be set in settings.json). */
  memoryModel?: ModelSelectionSpec;
  /** Enable ephemeral triage sessions for Inbox/Heartbeat batches (default true). */
  triageEnabled?: boolean;
  /** Optional clock override for deterministic tests. */
  now?: () => Date;
  /** Optional fetch override for tests. */
  fetchImpl?: typeof fetch;
}

/* -------------------------------------------------------------------------- */
/* Minimal DSH / Cordis runtime contract (duck-typed for zero tight coupling) */
/* -------------------------------------------------------------------------- */

export type Disposer = () => void;

export type DshPromptMode = 'queue' | 'steer';

export type DshPromptContentPart = {
  readonly type: 'text';
  readonly text: string;
};

export interface DshSessionPromptRequest {
  readonly requestId: string;
  readonly sessionId: string;
  readonly mode: DshPromptMode;
  readonly content: readonly DshPromptContentPart[];
  readonly clientTimeZone?: string;
}

export interface DshContentBlock {
  type?: string;
  text?: string;
  [key: string]: unknown;
}

export interface DshMessage {
  id?: string;
  role?: string;
  content?: string | readonly DshContentBlock[];
  source?: { kind?: string; [key: string]: unknown };
  [key: string]: unknown;
}

export interface DshSessionEvent {
  type: string;
  seq?: number;
  time?: number;
  data?: DshMessage & { message?: DshMessage; [key: string]: unknown };
  /** Optional flat fields kept for lightweight test mocks. */
  role?: string;
  text?: string;
  content?: unknown;
  timestamp?: string | number;
  [key: string]: unknown;
}

export interface DshToolSpec {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  output?: {
    schema?: Record<string, unknown>;
    render?: (args: unknown, value: unknown) => Array<{ type: 'text'; text: string }>;
  };
  execute: (
    args: Record<string, unknown>,
    execution: { signal?: AbortSignal },
  ) => Promise<unknown>;
}

export interface DshSessionListEntry {
  readonly id?: string;
  readonly sessionId?: string;
  readonly title?: string;
  readonly displayTitle?: string;
  readonly cwd?: string;
  readonly workspaceId?: string;
  readonly status?: string;
  readonly running?: boolean;
  readonly origin?: string;
  readonly projections?: {
    readonly values?: {
      readonly title?: string | null;
      readonly [key: string]: unknown;
    };
  };
}

export interface DshSessionPersistenceSnapshot {
  readonly header?: {
    readonly id?: string;
    readonly cwd?: string;
    readonly origin?: string;
    readonly [key: string]: unknown;
  };
  readonly [key: string]: unknown;
}

export interface DshPeerScope {
  readonly id?: string;
  readonly principal?: {
    readonly kind?: string;
    readonly [key: string]: unknown;
  };
  readonly [key: string]: unknown;
}

export interface DshAgent {
  readonly id: string;
  readonly status?: 'idle' | 'running' | string;
  readonly title?: string;
  readonly displayTitle?: string;
  readonly cwd?: string;
  readonly workspaceId?: string;
  readonly model?: {
    current(): Readonly<ModelSelectionSpec> | undefined;
    select(selection: Readonly<ModelSelectionSpec>): void;
  };
  readonly session: {
    readonly title?: string;
    readonly cwd?: string;
    readonly workspaceId?: string;
    readonly header?: {
      readonly id?: string;
      readonly cwd?: string;
      readonly origin?: string;
    };
    snapshotEvents(): readonly DshSessionEvent[];
  };
  readonly ctx: {
    systemPrompt: {
      section(options: {
        name: string;
        order: number;
        interpolate?: boolean;
        text: (context?: unknown) => string;
      }): Disposer;
    };
    tools: {
      register(tool: DshToolSpec): Disposer;
      restrict(filter: { allow: readonly string[] }): Disposer;
    };
  };
  /** Optional direct delivery method exposed on legacy/mock runtimes. */
  prompt?: (text: string, options?: { mode?: DshPromptMode }) => Promise<void>;
}

export interface DshWebRoute {
  kind: 'exact' | 'prefix';
  path: string;
  auth?: 'required' | 'none';
  handler: (req: IncomingMessage, res: ServerResponse, peer?: DshPeerScope) => void | Promise<void>;
}

export interface DshWebServer {
  register(route: DshWebRoute): Disposer;
}

export interface DshScheduleService {
  catalog(): Promise<NativeSchedule[]>;
  remoteCreate(request: Record<string, unknown>, signal?: AbortSignal): Promise<NativeSchedule>;
  create?(request: Record<string, unknown>, actorSessionId?: string, signal?: AbortSignal): Promise<unknown>;
  remoteEdit(request: Record<string, unknown>, signal?: AbortSignal): Promise<unknown>;
  edit?(request: Record<string, unknown>, actorSessionId?: string, signal?: AbortSignal): Promise<unknown>;
  run?(request: { id: string }, signal?: AbortSignal): Promise<unknown>;
  remoteHistory?(request: { id: string; limit: number; before?: string }, signal?: AbortSignal): Promise<ScheduleDeliveryHistoryResult | { code: string }>;
  history?(request: { id: string; limit: number; before?: string }, signal?: AbortSignal): Promise<ScheduleDeliveryHistoryResult | { code: string }>;
  deleteInactive?(signal?: AbortSignal): Promise<unknown>;
}

export interface DshContext {
  readonly logger?: {
    info?: (...args: unknown[]) => void;
    warn?: (...args: unknown[]) => void;
    error?: (...args: unknown[]) => void;
  };
  readonly agents: {
    get(sessionId: string): DshAgent | undefined;
    list?: () => DshAgent[];
  };
  readonly modelController?: {
    catalog(): Promise<unknown>;
  };
  readonly sessionTitle?: {
    get(session: unknown): { readonly title?: string } | undefined;
  };
  readonly sessionPersistence?: {
    stat?(sessionId: string): Promise<unknown>;
    list?():
      | Promise<readonly (DshSessionListEntry | DshSessionPersistenceSnapshot)[]>
      | readonly (DshSessionListEntry | DshSessionPersistenceSnapshot)[];
  };
  readonly workspaceRegistry: {
    create(cwd: string): Promise<{ id: string }>;
    list?: () => Array<{ id: string; path?: string; title?: string }>;
    pinSession?: (sessionId: string) => Promise<void>;
    unpinSession?: (sessionId: string) => Promise<void>;
    archiveSession?: (sessionId: string, options?: { stopActivity?: boolean }) => Promise<unknown>;
  };
  readonly sessionController: {
    resolveAgent(sessionId: string): Promise<{ agent: DshAgent } | { error: { code: string; message?: string } }>;
    create(options: { sessionId: string; workspaceId?: string; cwd?: string; agentPreset?: string }): Promise<unknown>;
    rename(options: { sessionId: string; title: string }): Promise<unknown>;
    list?: (
      request?: Record<string, unknown>,
      signal?: AbortSignal,
    ) =>
      | Promise<readonly DshSessionListEntry[] | { readonly items: readonly DshSessionListEntry[] }>
      | readonly DshSessionListEntry[]
      | { readonly items: readonly DshSessionListEntry[] };
    prompt?: (request: DshSessionPromptRequest, signal: AbortSignal) => Promise<unknown>;
    selectModel?: (request: ModelSelectionSpec & { sessionId: string }) => Promise<{ selected: ModelSelectionSpec }>;
    modelCatalog?: () => Promise<unknown>;
    /** Optional cleanup hooks for ephemeral sessions (duck-typed for forward compatibility). */
    delete?: (options: { sessionId: string }) => Promise<unknown>;
    archive?: (options: { sessionId: string }) => Promise<unknown>;
    dispose?: (options: { sessionId: string }) => Promise<unknown>;
  };
  readonly webServer?: DshWebServer;
  readonly schedule?: DshScheduleService;
  readonly skills?: {
    register?(skill: {
      name: string;
      description: string;
      whenToUse: string;
      path: string;
      content: string;
      source: 'bundled';
      resourceBase: { kind: 'directory'; path: string };
      invocation: { modelInvocable: boolean; userInvocable: boolean };
    }): Disposer;
    list(options?: { cwd?: string }): Promise<Array<{ name: string; description: string; source?: string }>>;
  };
  get?: (name: string) => unknown;
  inject?: (deps: readonly string[], callback: (scoped: DshContext) => void) => unknown;
  /** Cordis 4 lifecycle teardown hook (preferred over legacy `dispose` event). */
  effect?: (execute: () => Disposer | void, label?: string) => unknown;
  on(event: 'agent/created', listener: (payload: { agent: DshAgent }) => unknown): Disposer;
  on(event: 'agent/status', listener: (payload: { agent: DshAgent; status: 'idle' | 'running' | string }) => unknown): Disposer;
  on(event: 'agent/error', listener: (payload: { agent: DshAgent; turn?: number; step?: number; error: unknown }) => unknown): Disposer;
  on(event: 'agent/disposed', listener: (payload: { agent: DshAgent }) => unknown): Disposer;
  on(event: 'schedule/changed', listener: () => unknown): Disposer;
  on(event: 'dispose', listener: () => unknown): Disposer;
}
