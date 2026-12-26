import type {
  AutopilotSettings,
  CatalogData,
  BootstrapStatus,
  DshTransportGlobal,
  MemoryContextPreview,
  MemoryTidyReport,
  HeartbeatResult,
  LongTermAuditResult,
  MemoryCandidate,
  MemoryFileEntry,
  MemoryGitCommit,
  MemoryItem,
  MemoryLayer,
  MemoryProposalAction,
  MemoryProposalCard,
  MemorySearchHit,
  ModelSelectionSpec,
  ScheduleCatalogItem,
  ScheduleDeliveryHistoryResult,
  SnapshotData,
  SnoozeAction,
  TaskView,
  TranscriptTurn,
  WorkspaceProfileStatus,
} from './types.ts';

const API_RELATIVE_BASE = 'api/autopilot';
const API_FALLBACK_BASE = '/api/autopilot';

export interface ResolvedAutopilotEndpoint {
  url: string;
  crossOrigin: boolean;
}

function readTransportStreamBaseUrl(): string | undefined {
  const g = globalThis as typeof globalThis & { __DSH_TRANSPORT__?: DshTransportGlobal };
  const raw = g.__DSH_TRANSPORT__?.streamBaseUrl;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : undefined;
}

function isCrossOriginUrl(targetUrl: URL): boolean {
  if (typeof window === 'undefined' || !window.location?.origin) return false;
  const currentOrigin = window.location.origin;
  if (!currentOrigin || currentOrigin === 'null') return true;
  return targetUrl.origin !== currentOrigin;
}

export function resolveAutopilotEndpoint(path: string): ResolvedAutopilotEndpoint {
  const suffix = path.startsWith('/') ? path : `/${path}`;
  const relativePath = `${API_RELATIVE_BASE}${suffix}`;

  const streamBase = readTransportStreamBaseUrl();
  if (streamBase) {
    try {
      const base = streamBase.endsWith('/') ? streamBase : `${streamBase}/`;
      const resolved = new URL(relativePath, base);
      return { url: resolved.toString(), crossOrigin: isCrossOriginUrl(resolved) };
    } catch {
      // Fall through to document.baseURI / fallback path.
    }
  }

  const docBase = typeof document !== 'undefined' && typeof document.baseURI === 'string' ? document.baseURI : '';
  if (docBase && /^https?:\/\//i.test(docBase)) {
    try {
      const resolved = new URL(relativePath, docBase);
      return { url: resolved.toString(), crossOrigin: isCrossOriginUrl(resolved) };
    } catch {
      // Fall through to fallback path.
    }
  }

  return { url: `${API_FALLBACK_BASE}${suffix}`, crossOrigin: false };
}

export function resolveAutopilotUrl(path: string): string {
  return resolveAutopilotEndpoint(path).url;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('Accept', 'application/json');
  if (init?.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const { url, crossOrigin } = resolveAutopilotEndpoint(path);
  const res = await fetch(url, {
    credentials: crossOrigin ? 'include' : 'same-origin',
    ...init,
    headers,
  });

  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (cause) {
    throw new Error(res.ok ? `Invalid JSON response from ${path}` : `HTTP ${res.status}: ${text}`, { cause });
  }
  if (!res.ok) {
    const msg = parsed && typeof parsed === 'object' && 'error' in parsed && typeof parsed.error === 'string'
      ? parsed.error : `HTTP ${res.status}`;
    throw new Error(msg);
  }

  return parsed as T;
}

export function fetchSnapshot(): Promise<SnapshotData> {
  return requestJson<SnapshotData>('/snapshot');
}

export function fetchCatalog(cwd?: string): Promise<CatalogData> {
  const query = cwd ? `?cwd=${encodeURIComponent(cwd)}` : '';
  return requestJson<CatalogData>(`/catalog${query}`);
}

export function patchSettings(patch: Record<string, unknown>): Promise<{ settings: AutopilotSettings }> {
  return requestJson<{ settings: AutopilotSettings }>('/settings', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export function sendMasterMessage(text: string, mode: 'steer' | 'queue' = 'steer'): Promise<{ sent: boolean }> {
  return requestJson<{ sent: boolean }>('/master/message', {
    method: 'POST',
    body: JSON.stringify({ text, mode }),
  });
}

export function createTask(payload: {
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
}): Promise<{ task: TaskView }> {
  return requestJson<{ task: TaskView }>('/tasks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTask(id: string, patch: Record<string, unknown>): Promise<{ task: TaskView }> {
  return requestJson<{ task: TaskView }>(`/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export function completeTask(id: string, forceArchive = false): Promise<{ task: TaskView }> {
  return requestJson<{ task: TaskView }>(`/tasks/${encodeURIComponent(id)}/complete`, {
    method: 'POST',
    body: JSON.stringify(forceArchive ? { forceArchive: true } : {}),
  });
}

export function reopenTask(id: string, restore?: Record<string, unknown>): Promise<{ task: TaskView }> {
  return requestJson<{ task: TaskView }>(`/tasks/${encodeURIComponent(id)}/reopen`, {
    method: 'POST',
    body: JSON.stringify(restore ?? {}),
  });
}

export function snoozeTask(id: string, until: string, action: SnoozeAction = 'notify'): Promise<{ task: TaskView }> {
  return requestJson<{ task: TaskView }>(`/tasks/${encodeURIComponent(id)}/snooze`, {
    method: 'POST',
    body: JSON.stringify({ until, action }),
  });
}

export function wakeTask(id: string, prompt?: string): Promise<{ task: TaskView }> {
  return requestJson<{ task: TaskView }>(`/tasks/${encodeURIComponent(id)}/wake`, {
    method: 'POST',
    body: JSON.stringify(prompt ? { prompt } : {}),
  });
}

export function answerTaskOption(id: string, option: string): Promise<{ task: TaskView }> {
  return requestJson<{ task: TaskView }>(`/tasks/${encodeURIComponent(id)}/option`, {
    method: 'POST',
    body: JSON.stringify({ option }),
  });
}

export function replyTask(id: string, text: string, mode: 'queue' | 'steer' = 'queue'): Promise<{ task: TaskView }> {
  return requestJson<{ task: TaskView }>(`/tasks/${encodeURIComponent(id)}/reply`, {
    method: 'POST',
    body: JSON.stringify({ text, mode }),
  });
}

export function retryTask(id: string, prompt?: string): Promise<{ task: TaskView }> {
  return requestJson<{ task: TaskView }>(`/tasks/${encodeURIComponent(id)}/retry`, {
    method: 'POST',
    body: JSON.stringify(prompt ? { prompt } : {}),
  });
}

export function fetchTaskTail(id: string, limit = 6): Promise<{ task: TaskView; turns: TranscriptTurn[] }> {
  return requestJson<{ task: TaskView; turns: TranscriptTurn[] }>(
    `/tasks/${encodeURIComponent(id)}/tail?limit=${encodeURIComponent(String(limit))}`,
  );
}

export function nudgeHeartbeat(): Promise<{ result: HeartbeatResult }> {
  return requestJson<{ result: HeartbeatResult }>('/heartbeat/nudge', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function deleteTask(id: string): Promise<{ deleted: boolean; id: string }> {
  return requestJson<{ deleted: boolean; id: string }>(`/tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

/* ----------------------------- Memory Hub ------------------------------- */

export function proposeMemoryCandidate(payload: {
  content: string;
  source?: string;
  suggestedLayer?: MemoryLayer;
  suggestedProject?: string;
}): Promise<{ candidate: MemoryCandidate; deduplicated: boolean }> {
  return requestJson('/memory/candidates', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function promoteMemoryCandidate(
  id: string,
  payload: { layer: MemoryLayer; projectCwd?: string; content?: string },
): Promise<{ item: MemoryItem; candidate: MemoryCandidate }> {
  return requestJson(`/memory/candidates/${encodeURIComponent(id)}/promote`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function dropMemoryCandidate(id: string): Promise<{ deleted: boolean; candidate: MemoryCandidate }> {
  return requestJson(`/memory/candidates/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function addFormalMemory(payload: {
  layer: MemoryLayer;
  projectCwd?: string;
  content: string;
}): Promise<{ item: MemoryItem }> {
  return requestJson('/memory/formal', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateFormalMemory(
  id: string,
  payload: { layer: MemoryLayer; projectCwd?: string; content: string },
): Promise<{ item: MemoryItem }> {
  return requestJson(`/memory/formal/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteFormalMemory(
  id: string,
  payload: { layer: MemoryLayer; projectCwd?: string },
): Promise<{ deleted: boolean; item: MemoryItem }> {
  const params = new URLSearchParams({ layer: payload.layer });
  if (payload.projectCwd) params.set('projectCwd', payload.projectCwd);
  return requestJson(`/memory/formal/${encodeURIComponent(id)}?${params.toString()}`, {
    method: 'DELETE',
  });
}

export function demoteFormalMemory(
  id: string,
  payload: { layer: MemoryLayer; projectCwd?: string },
): Promise<{ candidate: MemoryCandidate; removed: MemoryItem }> {
  return requestJson(`/memory/formal/${encodeURIComponent(id)}/demote`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/* --------------------- Dual-Track Memory & .md Index -------------------- */

export function fetchMemoryFiles(includeGit = false): Promise<{
  files: MemoryFileEntry[];
  proposals: MemoryProposalCard[];
  archivedProposals: MemoryProposalCard[];
  gitHistory: MemoryGitCommit[];
  audit?: LongTermAuditResult;
  workspaceProfiles?: WorkspaceProfileStatus[];
}> {
  return requestJson(`/memory/files?includeGit=${includeGit ? '1' : '0'}`);
}

export function fetchMemoryGitHistory(limit = 20): Promise<{ gitHistory: MemoryGitCommit[] }> {
  return requestJson(`/memory/git/history?limit=${encodeURIComponent(String(limit))}`);
}

export function revertLongTermDirty(): Promise<{ audit: LongTermAuditResult }> {
  return requestJson('/memory/audit/revert', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function commitLongTermDirty(message?: string): Promise<{
  committed: boolean;
  commitHash?: string;
  audit: LongTermAuditResult;
}> {
  return requestJson('/memory/audit/commit', {
    method: 'POST',
    body: JSON.stringify(message ? { message } : {}),
  });
}

export function requestWorkspaceProfile(payload: {
  cwd: string;
  title?: string;
  model?: ModelSelectionSpec;
}): Promise<{ task: TaskView; profileRelPath: string }> {
  return requestJson('/memory/workspace-profile', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function readMemoryFile(path: string): Promise<{
  relPath: string;
  absPath: string;
  content: string;
  updatedAt: string;
}> {
  return requestJson(`/memory/file?path=${encodeURIComponent(path)}`);
}

export function saveMemoryFile(
  path: string,
  content: string,
  message?: string,
  createOnly = false,
): Promise<{
  relPath: string;
  absPath: string;
  updatedAt: string;
  committed?: boolean;
  commitHash?: string;
}> {
  return requestJson('/memory/file', {
    method: 'PUT',
    headers: createOnly ? { 'If-None-Match': '*' } : undefined,
    body: JSON.stringify({ path, content, ...(message ? { message } : {}) }),
  });
}

export function searchMemories(q: string, track: 'all' | 'long_term' | 'runtime', workspaceId: string): Promise<{ hits: MemorySearchHit[] }> {
  const params = new URLSearchParams({ q });
  if (track !== 'all') params.set('track', track);
  if (workspaceId) params.set('workspaceId', workspaceId);
  return requestJson(`/memory/search?${params.toString()}`);
}

export function deleteMemoryFile(path: string): Promise<{ relPath: string }> {
  return requestJson(`/memory/file?path=${encodeURIComponent(path)}`, { method: 'DELETE' });
}

export function renameMemoryFile(from: string, to: string): Promise<{ relPath: string }> {
  return requestJson('/memory/file/rename', { method: 'POST', body: JSON.stringify({ from, to }) });
}

export function getCommitDiff(hash: string): Promise<{ diff: string }> {
  return requestJson(`/memory/git/diff?hash=${encodeURIComponent(hash)}`);
}

export function revertMemoryCommit(hash: string, relPath?: string): Promise<{ committed: boolean; hash?: string }> {
  return requestJson('/memory/git/revert', { method: 'POST', body: JSON.stringify({ hash, relPath }) });
}

export function restoreMemoryProposal(id: string): Promise<{ card: MemoryProposalCard }> {
  return requestJson(`/memory/proposals/${encodeURIComponent(id)}/restore`, { method: 'POST', body: '{}' });
}

export function consolidateMemory(): Promise<{ sessionId: string }> {
  return requestJson('/memory/consolidate', { method: 'POST', body: '{}' });
}

export function fetchContextPreview(role: 'master' | 'worker', cwd: string): Promise<MemoryContextPreview> {
  const params = new URLSearchParams({ role });
  if (role === 'worker') params.set('cwd', cwd);
  return requestJson(`/memory/context-preview?${params}`);
}

export function getBootstrapStatus(): Promise<BootstrapStatus> {
  return requestJson('/bootstrap');
}

export function runBootstrap(generateMissingProfiles: boolean, ensureMaster: boolean): Promise<BootstrapStatus> {
  return requestJson('/bootstrap', { method: 'POST', body: JSON.stringify({ generateMissingProfiles, ensureMaster }) });
}

export function approveMemoryProposal(
  id: string,
  overrides?: { target?: string; section?: string; action?: MemoryProposalAction; content?: string },
): Promise<{ card: MemoryProposalCard; target: string; committed?: boolean; commitHash?: string }> {
  return requestJson(`/memory/proposals/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    body: JSON.stringify(overrides ?? {}),
  });
}

export function rejectMemoryProposal(id: string): Promise<{ card: MemoryProposalCard }> {
  return requestJson(`/memory/proposals/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function tidyMemories(): Promise<{ result: MemoryTidyReport }> {
  return requestJson('/memory/tidy', { method: 'POST', body: JSON.stringify({}) });
}

export function distillMemoriesNow(): Promise<{
  sessionsChecked: number;
  candidatesAdded: number;
  mode?: 'external-distiller' | 'ephemeral-session' | 'nothing-to-distill';
  sessionId?: string;
  sessionIds?: string[];
  model?: ModelSelectionSpec;
}> {
  return requestJson('/memory/distill', { method: 'POST', body: JSON.stringify({}) });
}

/* --------------------------- Native Schedules --------------------------- */

export function fetchSchedules(): Promise<{ available: boolean; items: ScheduleCatalogItem[] }> {
  return requestJson('/schedules');
}

export function createSchedule(payload: Record<string, unknown>): Promise<{ item: ScheduleCatalogItem }> {
  return requestJson('/schedules', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateSchedule(id: string, payload: Record<string, unknown>): Promise<{ item: ScheduleCatalogItem }> {
  return requestJson(`/schedules/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteSchedule(id: string, expectedUpdatedAt?: string): Promise<{ result: unknown }> {
  const params = new URLSearchParams();
  if (expectedUpdatedAt) params.set('expectedUpdatedAt', expectedUpdatedAt);
  const query = params.toString();
  return requestJson(`/schedules/${encodeURIComponent(id)}${query ? `?${query}` : ''}`, {
    method: 'DELETE',
  });
}

export function runSchedule(id: string): Promise<{ result: unknown }> {
  return requestJson(`/schedules/${encodeURIComponent(id)}/run`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function fetchScheduleHistory(
  id: string,
  limit = 20,
  before?: string,
): Promise<{ history: ScheduleDeliveryHistoryResult }> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (before) params.set('before', before);
  return requestJson(`/schedules/${encodeURIComponent(id)}/history?${params.toString()}`);
}

export function deleteInactiveSchedules(): Promise<{ result: unknown }> {
  return requestJson('/schedules/inactive', {
    method: 'DELETE',
  });
}

export function adoptSchedule(id: string): Promise<{ task: TaskView }> {
  return requestJson(`/schedules/${encodeURIComponent(id)}/adopt`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}
