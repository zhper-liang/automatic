import type {
  DshSessionListStateLike,
  DshSessionUiStatusLike,
  ModelSelectionSpec,
  NativePendingItem,
  ScheduleCatalogItem,
  TaskView,
} from '../types.ts';

export const WEEKDAY_LABELS = [
  { num: 1, label: '一' },
  { num: 2, label: '二' },
  { num: 3, label: '三' },
  { num: 4, label: '四' },
  { num: 5, label: '五' },
  { num: 6, label: '六' },
  { num: 7, label: '日' },
] as const;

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
  if (task.running) return '运行中';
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

export function formatScheduleRule(item: ScheduleCatalogItem): string {
  const shortTime = item.time ? item.time.slice(0, 5) : '';
  switch (item.kind) {
    case 'daily':
      return `每天 ${shortTime}`;
    case 'weekly': {
      const days = (item.weekdays ?? [])
        .map((d) => WEEKDAY_LABELS.find((w) => w.num === d)?.label ?? String(d))
        .join('、');
      return `每周${days} ${shortTime}`;
    }
    case 'every': {
      const mins = Math.round((item.everySeconds ?? 60) / 60);
      return `每 ${mins >= 1 ? `${mins} 分钟` : `${item.everySeconds} 秒`}`;
    }
    case 'after': {
      const mins = Math.round((item.afterSeconds ?? 60) / 60);
      return `${mins >= 1 ? `${mins} 分钟后` : `${item.afterSeconds} 秒后`}`;
    }
    case 'at':
      return '一次性定时';
    case 'cron':
      return `Cron: ${item.expression || ''}`;
    case 'rrule':
      return 'RRULE';
    default:
      return item.kind;
  }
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
    anchor.closest?.('li, [role="treeitem"], [role="listitem"], [data-session-id], button, a, [role="button"]') ??
    null;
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

function hasOtherVisibleSiblings(row: SidebarElementLike): boolean {
  const parent = row.parentElement;
  if (!parent) return false;
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (!child || child === row) continue;
    if (child.getAttribute(HIDDEN_MASTER_ROW_ATTR) === 'true') continue;
    return true;
  }
  return false;
}

function findDedicatedWorkspaceGroup(row: SidebarElementLike, expectedBase: string): SidebarElementLike | null {
  if (hasOtherVisibleSiblings(row)) return null;
  const rowText = (row.textContent ?? '').trim().toLowerCase();
  let cur = row.parentElement;
  for (let depth = 0; depth < 5 && cur; depth++) {
    if (SIDEBAR_STOP_TAGS.has(cur.tagName.toUpperCase())) break;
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
  if (typeof MutationObserver === 'function' && row.parentElement && 'nodeType' in (row.parentElement as object)) {
    observer = new MutationObserver(() => syncWorkspaceGroup());
    observer.observe(row.parentElement as unknown as Node, { childList: true });
  }

  return () => {
    observer?.disconnect();
    row.removeAttribute(HIDDEN_MASTER_ROW_ATTR);
    if (!hasOtherHiddenSiblings(row)) {
      wsGroup?.removeAttribute(HIDDEN_MASTER_WS_ATTR);
    }
  };
}
