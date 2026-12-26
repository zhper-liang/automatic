import type {
  DshSessionListStateLike,
  DshSessionUiStatusLike,
  ModelSelectionSpec,
  NativePendingItem,
  SnapshotData,
  TaskView,
} from '../types.ts';

import { formatRelativeScheduleTime, formatScheduleRule, WEEKDAY_LABELS } from '../../schedule.ts';
export { formatRelativeScheduleTime, formatScheduleRule, WEEKDAY_LABELS };

/**
 * Pure primitive selector for `useSessionStatus`: returns a stable string signature of ONLY
 * sessions with active `pendingInteraction`. While normal sessions stream tokens, this string
 * stays identical (`Object.is === true`), preventing downstream React re-renders.
 */
export function selectNativePendingKey(
  statusMap: ReadonlyMap<string, DshSessionUiStatusLike> | undefined,
): string {
  if (!statusMap || typeof statusMap.entries !== 'function') return '';
  let sig = '';
  for (const [sessionId, status] of statusMap.entries()) {
    const p = status?.pendingInteraction;
    if (!p) continue;
    if (sessionId.startsWith('autopilot-triage-') || sessionId.startsWith('autopilot-distill-')) continue;
    sig += `${sessionId}\x1f${p.kind || 'interaction'}\x1f${p.key}\x1e`;
  }
  return sig;
}

export function parseNativePendingKey(
  pendingKey: string,
  tasks: readonly TaskView[],
  sessionById?: Record<string, { title?: string; displayTitle?: string; cwd?: string }>,
): NativePendingItem[] {
  if (!pendingKey) return [];
  const handledTaskSessions = new Set(
    tasks.filter((t) => t.column === 'needs_you' || t.column === 'done').map((t) => t.sessionId),
  );
  const out: NativePendingItem[] = [];
  for (const row of pendingKey.split('\x1e')) {
    if (!row) continue;
    const [sessionId = '', kind = 'interaction', key = ''] = row.split('\x1f');
    if (!sessionId || handledTaskSessions.has(sessionId)) continue;
    const summary = sessionById?.[sessionId];
    const title = summary?.displayTitle || summary?.title || sessionId;
    out.push({ sessionId, title, cwd: summary?.cwd, kind, key });
  }
  return out;
}

export function selectSessionMetaKey(
  state: DshSessionListStateLike | undefined,
  ids: readonly string[],
): string {
  const byId = state?.byId;
  if (!byId || ids.length === 0) return '';
  let out = '';
  for (const id of ids) {
    const info = byId[id];
    if (!info) continue;
    out += `${id}\x1f${info.displayTitle || info.title || ''}\x1f${info.cwd || ''}\x1e`;
  }
  return out;
}

export function parseSessionMetaKey(
  metaKey: string,
): DshSessionListStateLike | undefined {
  if (!metaKey) return undefined;
  const byId: Record<string, { id: string; title?: string; displayTitle?: string; cwd?: string }> = {};
  for (const row of metaKey.split('\x1e')) {
    if (!row) continue;
    const [id = '', title = '', cwd = ''] = row.split('\x1f');
    if (!id) continue;
    byId[id] = { id, ...(title ? { displayTitle: title, title } : {}), ...(cwd ? { cwd } : {}) };
  }
  return { byId };
}

export function collectNativePendingSessions(
  statusMap: ReadonlyMap<string, DshSessionUiStatusLike> | undefined,
  sessionList: DshSessionListStateLike | undefined,
  tasks: readonly TaskView[],
): NativePendingItem[] {
  if (!statusMap || typeof statusMap.entries !== 'function') return [];
  const handledTaskSessions = new Set(
    tasks.filter((t) => t.column === 'needs_you' || t.column === 'done').map((t) => t.sessionId),
  );
  const out: NativePendingItem[] = [];
  for (const [sessionId, status] of statusMap.entries()) {
    if (sessionId.startsWith('autopilot-triage-') || sessionId.startsWith('autopilot-distill-')) continue;
    if (!status?.pendingInteraction) continue;
    if (handledTaskSessions.has(sessionId)) continue;
    const summary = sessionList?.byId?.[sessionId];
    const title = summary?.displayTitle || summary?.title || sessionId;
    out.push({
      sessionId,
      title,
      cwd: summary?.cwd,
      kind: status.pendingInteraction.kind || 'interaction',
      key: status.pendingInteraction.key,
    });
  }
  return out;
}

export function countNeedsYouTotal(
  tasks: readonly TaskView[],
  nativePending: readonly NativePendingItem[],
): number {
  return tasks.filter((t) => t.column === 'needs_you').length + nativePending.length;
}

export function computeSnoozeIso(preset: '2h' | 'tomorrow9' | 'nextMon9', now = new Date()): string {
  const d = new Date(now.getTime());
  if (preset === '2h') {
    d.setTime(d.getTime() + 2 * 60 * 60 * 1000);
    return d.toISOString();
  }
  if (preset === 'tomorrow9') {
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return d.toISOString();
  }
  // Upcoming Monday at 09:00 local time (at least 1 day ahead).
  const day = d.getDay(); // 0=Sun..6=Sat
  const daysUntilMon = ((8 - day) % 7) || 7;
  d.setDate(d.getDate() + daysUntilMon);
  d.setHours(9, 0, 0, 0);
  return d.toISOString();
}

export function encodeModelKey(spec?: ModelSelectionSpec): string {
  if (!spec) return '';
  return `${spec.provider}/${spec.model}`;
}

export function decodeModelKey(raw: string): ModelSelectionSpec | undefined {
  const trimmed = raw.trim();
  const slash = trimmed.indexOf('/');
  if (slash <= 0 || slash === trimmed.length - 1) return undefined;
  return {
    provider: trimmed.slice(0, slash),
    model: trimmed.slice(slash + 1),
  };
}

export function formatModelLabel(spec?: ModelSelectionSpec): string {
  if (!spec) return '跟随默认';
  return spec.reasoningEffort ? `${spec.model} (${spec.reasoningEffort})` : spec.model;
}

export function shortPath(cwd: string): string {
  const clean = cwd.trim();
  if (!clean) return '~';
  const parts = clean.split('/').filter(Boolean);
  return parts.length >= 2 ? parts.slice(-2).join('/') : clean;
}

export function formatCompactTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso;
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function formatTaskStatusLabel(task: TaskView): string {
  if (task.lastError) return '出错';
  if (task.running || (task.column === 'running' && task.schedule?.executionActive)) return '运行中';
  if (task.column === 'triage') return '待完善';
  if (task.column === 'done') return '已完成';
  if (task.column === 'later') {
    if (task.schedule?.mode === 'recurring') {
      return task.schedule.paused ? '周期已暂停' : task.schedule.summary || '周期执行';
    }
    if (task.snoozedUntil) {
      return `${formatCompactTime(task.snoozedUntil)}${task.snoozeAction === 'wake_worker' ? ' 自动执行' : ''}`;
    }
    if (task.schedule?.nextRunAt) {
      return formatCompactTime(task.schedule.nextRunAt);
    }
    return '已排期';
  }
  if (task.attentionReason === 'followup') return '跟进到期';
  if (task.attentionReason === 'blocked') return '待拍板';
  return '待验收';
}

export function nativePendingLabel(kind: string): string {
  if (kind.includes('approval')) return '等待批准工具或命令执行';
  if (kind.includes('question') || kind.includes('ask')) return '等待回答代理提问';
  return `等待交互 (${kind})`;
}

export function projectNativeSchedules(
  snapshot: Pick<SnapshotData, 'tasks' | 'masterSessionId' | 'masterCwd' | 'nativeSchedules' | 'defaultCwd'>,
  sessions?: DshSessionListStateLike,
) {
  const taskCwds = new Map(snapshot.tasks.map((task) => [task.sessionId, task.cwd]));
  if (snapshot.masterCwd) taskCwds.set(snapshot.masterSessionId, snapshot.masterCwd);
  return snapshot.nativeSchedules.map((item) => {
    const sessionId = item.target.kind === 'session' ? item.target.sessionId : item.lastDelivery?.targetSessionId;
    const cwd = item.target.kind === 'session'
      ? sessions?.byId?.[item.target.sessionId]?.cwd ?? taskCwds.get(item.target.sessionId)
      : item.target.create.cwd ?? snapshot.defaultCwd;
    return { item, cwd, sessionId };
  });
}

export type NativeScheduleView = ReturnType<typeof projectNativeSchedules>[number];

export function filterNativeSchedules(schedules: NativeScheduleView[], workspace: string, query: string) {
  const text = query.trim().toLowerCase();
  return schedules.filter(({ item, cwd }) =>
    (workspace === 'all' || cwd === workspace) &&
    [item.title, item.prompt, cwd, formatScheduleRule(item)].some((value) => value?.toLowerCase().includes(text)),
  );
}

export function buildRecurringTimingPayload(input: {
  kind: 'daily' | 'weekly' | 'every' | 'cron';
  clockTime: string;
  weekdays: number[];
  intervalMinutes: number;
  cronExpr: string;
  timeZone: string;
}): { timing: Record<string, unknown>; summary: string } {
  const normalizedTime = input.clockTime.length === 5 ? `${input.clockTime}:00` : input.clockTime;
  const shortClock = input.clockTime.slice(0, 5);
  if (input.kind === 'daily') {
    return {
      timing: { kind: 'daily', daily: { time: normalizedTime, time_zone: input.timeZone } },
      summary: `每天 ${shortClock}`,
    };
  }
  if (input.kind === 'weekly') {
    const days = input.weekdays.length ? input.weekdays : [1, 2, 3, 4, 5];
    const labels = days.map((d) => WEEKDAY_LABELS.find((w) => w.num === d)?.label ?? String(d)).join('、');
    return {
      timing: { kind: 'weekly', weekly: { time: normalizedTime, time_zone: input.timeZone, weekdays: days } },
      summary: `每周${labels} ${shortClock}`,
    };
  }
  if (input.kind === 'every') {
    const mins = Math.max(1, Math.round(input.intervalMinutes || 60));
    return {
      timing: { kind: 'every', every_seconds: mins * 60 },
      summary: `每 ${mins} 分钟`,
    };
  }
  const expr = input.cronExpr.trim() || '0 9 * * 1-5';
  return {
    timing: { kind: 'cron', cron: { expression: expr, time_zone: input.timeZone } },
    summary: `Cron: ${expr}`,
  };
}

export function filterTasksForBoard(
  tasks: readonly TaskView[],
  workspaceFilter: string,
  searchQuery: string,
): TaskView[] {
  const ws = workspaceFilter && workspaceFilter !== 'all' ? workspaceFilter.trim() : '';
  const q = searchQuery.trim().toLowerCase();
  return tasks.filter((task) => {
    if (ws && task.cwd !== ws) return false;
    if (!q) return true;
    return (
      task.title.toLowerCase().includes(q) ||
      task.summary.toLowerCase().includes(q) ||
      (task.description?.toLowerCase().includes(q) ?? false) ||
      task.cwd.toLowerCase().includes(q) ||
      (task.schedule?.summary?.toLowerCase().includes(q) ?? false)
    );
  });
}

export const HIDDEN_MASTER_ROW_ATTR = 'data-autopilot-hidden-master-row';
export const HIDDEN_MASTER_WS_ATTR = 'data-autopilot-hidden-master-ws';

export function isHiddenAutopilotSession(sessionId: string, masterId: string): boolean {
  return (
    sessionId === masterId ||
    sessionId.startsWith('autopilot-triage-') ||
    sessionId.startsWith('autopilot-distill-') ||
    sessionId.startsWith('autopilot-consolidate-')
  );
}

export interface SidebarElementLike {
  tagName: string;
  textContent: string | null;
  parentElement: SidebarElementLike | null;
  children: ArrayLike<SidebarElementLike>;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  closest?(selector: string): SidebarElementLike | null;
}

const SIDEBAR_STOP_TAGS = new Set(['ASIDE', 'NAV', 'MAIN', 'BODY', 'HTML']);
const UNSAFE_WS_BASES = new Set(['', '~', 'home', 'users', 'root']);

function isDedicatedMasterWorkspacePath(masterCwd?: string): string | null {
  if (!masterCwd?.trim()) return 'autopilot';
  const clean = masterCwd.replace(/\\/g, '/').replace(/\/+$/, '');
  const base = clean.split('/').pop()?.toLowerCase() ?? '';
  if (UNSAFE_WS_BASES.has(base)) return null;
  if (base === 'autopilot' || clean.toLowerCase().includes('/.dsh/')) {
    return base || 'autopilot';
  }
  return null;
}

function findMasterRowElement(anchor: SidebarElementLike): SidebarElementLike | null {
  const matched =
    anchor.closest?.(
      '[data-row-key^="session:"], li, [role="treeitem"], [role="listitem"], [data-session-id], button, a, [role="button"]',
    ) ?? null;
  let row = matched ?? anchor.parentElement;
  if (!row || SIDEBAR_STOP_TAGS.has(row.tagName.toUpperCase())) return null;
  if (
    row.tagName.toUpperCase() !== 'LI' &&
    row.parentElement &&
    row.parentElement.tagName.toUpperCase() === 'LI' &&
    row.parentElement.children.length <= 2
  ) {
    row = row.parentElement;
  }
  return SIDEBAR_STOP_TAGS.has(row.tagName.toUpperCase()) ? null : row;
}

function isNonSessionGroupChrome(el: SidebarElementLike): boolean {
  const rowKey = el.getAttribute('data-row-key');
  if (!rowKey) return false;
  return rowKey.startsWith('workspace:') || rowKey.startsWith('overflow:');
}

function hasOtherVisibleSiblings(row: SidebarElementLike): boolean {
  const parent = row.parentElement;
  if (!parent) return false;
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (!child || child === row) continue;
    if (child.getAttribute(HIDDEN_MASTER_ROW_ATTR) === 'true') continue;
    if (isNonSessionGroupChrome(child)) continue;
    return true;
  }
  return false;
}

function getWorkspaceHeaderText(group: SidebarElementLike): string | null {
  for (let i = 0; i < group.children.length; i++) {
    const child = group.children[i];
    if (!child) continue;
    const rowKey = child.getAttribute('data-row-key');
    if (rowKey?.startsWith('workspace:')) {
      return [
        child.getAttribute('title') ?? '',
        child.getAttribute('aria-label') ?? '',
        child.textContent ?? '',
      ]
        .join(' ')
        .trim()
        .toLowerCase();
    }
  }
  return null;
}

function findDedicatedWorkspaceGroup(row: SidebarElementLike, expectedBase: string): SidebarElementLike | null {
  if (hasOtherVisibleSiblings(row)) return null;
  const rowText = (row.textContent ?? '').trim().toLowerCase();
  let cur = row.parentElement;
  for (let depth = 0; depth < 5 && cur; depth++) {
    if (SIDEBAR_STOP_TAGS.has(cur.tagName.toUpperCase())) break;
    // DSH 0.3.x flat .groupSection: workspace header and session rows are direct siblings.
    const headerText = getWorkspaceHeaderText(cur);
    if (headerText !== null) {
      return headerText.includes(expectedBase) ? cur : null;
    }
    const totalText = (cur.textContent ?? '').trim().toLowerCase();
    const withoutRow = rowText ? totalText.replace(rowText, '').trim() : totalText;
    const titleAttr = (cur.getAttribute('title') ?? cur.getAttribute('aria-label') ?? '').toLowerCase();
    if (
      (withoutRow.includes(expectedBase) || titleAttr.includes(expectedBase)) &&
      withoutRow.length < 160
    ) {
      return cur;
    }
    cur = cur.parentElement;
  }
  return null;
}

function hasOtherHiddenSiblings(row: SidebarElementLike): boolean {
  const parent = row.parentElement;
  if (!parent) return false;
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (!child || child === row) continue;
    if (child.getAttribute(HIDDEN_MASTER_ROW_ATTR) === 'true') return true;
  }
  return false;
}

/**
 * Hides Master's sidebar session row (and its dedicated internal `~/.dsh/autopilot` workspace group
 * if and only if that workspace contains no other user sessions). Returns a cleanup callback.
 */
export function hideMasterSidebarRow(anchor: SidebarElementLike | null, masterCwd?: string): () => void {
  if (!anchor) return () => {};
  const row = findMasterRowElement(anchor);
  if (!row) return () => {};

  row.setAttribute(HIDDEN_MASTER_ROW_ATTR, 'true');

  const expectedBase = isDedicatedMasterWorkspacePath(masterCwd);
  let wsGroup: SidebarElementLike | null = null;

  const syncWorkspaceGroup = () => {
    if (!expectedBase) return;
    if (hasOtherVisibleSiblings(row)) {
      if (wsGroup) {
        wsGroup.removeAttribute(HIDDEN_MASTER_WS_ATTR);
        wsGroup = null;
      }
      return;
    }
    if (!wsGroup) {
      wsGroup = findDedicatedWorkspaceGroup(row, expectedBase);
    }
    if (wsGroup) {
      wsGroup.setAttribute(HIDDEN_MASTER_WS_ATTR, 'true');
    }
  };

  syncWorkspaceGroup();

  let observer: MutationObserver | undefined;
  let rafId: number | undefined;
  if (typeof MutationObserver === 'function' && row.parentElement && 'nodeType' in (row.parentElement as object)) {
    observer = new MutationObserver(() => {
      if (typeof requestAnimationFrame === 'function') {
        if (rafId !== undefined) return;
        rafId = requestAnimationFrame(() => {
          rafId = undefined;
          syncWorkspaceGroup();
        });
      } else {
        syncWorkspaceGroup();
      }
    });
    observer.observe(row.parentElement as unknown as Node, { childList: true });
  }

  return () => {
    if (rafId !== undefined && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
      rafId = undefined;
    }
    observer?.disconnect();
    row.removeAttribute(HIDDEN_MASTER_ROW_ATTR);
    if (!hasOtherHiddenSiblings(row)) {
      wsGroup?.removeAttribute(HIDDEN_MASTER_WS_ATTR);
    }
  };
}
