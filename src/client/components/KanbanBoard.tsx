import { useMemo, useState } from 'react';
import { clientStore, useAutopilotStore } from '../store.ts';
import type { DshSessionListStateLike, NativePendingItem } from '../types.ts';
import { DshSelect, type DshSelectOption } from './DshPrimitives.tsx';
import {
  FolderIcon,
  RefreshIcon,
  SearchIcon,
  SendIcon,
  XIcon,
} from './Icons.tsx';
import { NativePendingCard, NativeScheduleCard, TaskCard } from './TaskCard.tsx';
import { filterNativeSchedules, filterTasksForBoard, projectNativeSchedules, shortPath } from './helpers.ts';

export function KanbanBoard({
  sessions,
  nativePending,
  openSession,
}: {
  nativePending: readonly NativePendingItem[];
  sessions?: DshSessionListStateLike;
  openSession: (sessionId: string) => void;
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const catalog = useAutopilotStore((s) => s.catalog);
  const selectedWorkspace = useAutopilotStore((s) => s.selectedWorkspace);
  const searchQuery = useAutopilotStore((s) => s.searchQuery);
  const nudging = useAutopilotStore((s) => s.nudging);

  const [captureText, setCaptureText] = useState('');
  const [sending, setSending] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [nudgeFeedback, setNudgeFeedback] = useState<string | null>(null);

  const allTasks = snapshot?.tasks ?? [];
  const settings = snapshot?.settings;
  const autoSelectWorkspace = settings?.autoSelectWorkspace !== false;

  const schedules = useMemo(() => snapshot ? projectNativeSchedules(snapshot, sessions) : [], [snapshot, sessions]);
  const filteredSchedules = useMemo(() => filterNativeSchedules(schedules, selectedWorkspace, searchQuery),
    [schedules, selectedWorkspace, searchQuery]);

  const workspaceOptions = useMemo(() => {
    const map = new Map<string, { path: string; label: string; count: number }>();
    const add = (path?: string, title?: string, count = 0) => {
      if (!path?.trim()) return;
      if (!map.has(path)) {
        map.set(path, {
          path,
          label: title && title !== path ? `${title} (${shortPath(path)})` : shortPath(path),
          count,
        });
      } else {
        map.get(path)!.count += count;
      }
    };
    for (const w of snapshot?.workspaces ?? []) add(w.path, w.title);
    for (const w of catalog?.workspaces ?? []) add(w.path, w.title);
    if (settings?.defaultCwd) add(settings.defaultCwd);
    for (const { cwd } of schedules) add(cwd, undefined, 1);
    for (const task of allTasks) add(task.cwd, undefined, task.column === 'done' ? 0 : 1);
    return [...map.values()];
  }, [snapshot, catalog, settings, allTasks, schedules]);

  const workspaceSelectOptions = useMemo<DshSelectOption[]>(() => {
    const activeTotal = allTasks.filter((t) => t.column !== 'done').length + schedules.length;
    return [
      { value: 'all', label: `全部工作区 (${activeTotal})` },
      ...workspaceOptions.map((ws) => ({
        value: ws.path,
        label: `${ws.label} (${ws.count})`,
        description: ws.path,
      })),
    ];
  }, [allTasks, schedules.length, workspaceOptions]);

  const filteredTasks = useMemo(
    () => filterTasksForBoard(allTasks, selectedWorkspace, searchQuery),
    [allTasks, selectedWorkspace, searchQuery],
  );

  const filteredNative = useMemo(() => {
    const ws = selectedWorkspace !== 'all' ? selectedWorkspace : '';
    const q = searchQuery.trim().toLowerCase();
    return nativePending.filter((item) => {
      if (ws && item.cwd && item.cwd !== ws) return false;
      if (!q) return true;
      return item.title.toLowerCase().includes(q) || (item.cwd?.toLowerCase().includes(q) ?? false);
    });
  }, [nativePending, selectedWorkspace, searchQuery]);

  // 5-column order with auto-collapse on empty columns:
  // 1. 分诊 / 待完善 -> 2. 已排期 / 挂起 -> 3. 运行中 -> 4. 需要你处理 / 受阻 -> 5. 完成
  const columns = useMemo(
    () => [
      {
        key: 'triage',
        title: '分诊 / 待完善',
        dotClass: 'ap-dot-triage',
        items: filteredTasks.filter((t) => t.column === 'triage'),
        native: [] as NativePendingItem[],
      },
      {
        key: 'later',
        title: '已排期 / 挂起',
        dotClass: 'ap-dot-later',
        items: filteredTasks.filter((t) => t.column === 'later'),
        native: [] as NativePendingItem[],
      },
      {
        key: 'running',
        title: '运行中',
        dotClass: 'ap-dot-running',
        items: filteredTasks.filter((t) => t.column === 'running'),
        native: [] as NativePendingItem[],
      },
      {
        key: 'needs_you',
        title: '需要你处理 / 受阻',
        dotClass: 'ap-dot-needs',
        items: filteredTasks.filter((t) => t.column === 'needs_you'),
        native: filteredNative,
      },
      {
        key: 'done',
        title: '完成',
        dotClass: 'ap-dot-done',
        items: filteredTasks.filter((t) => t.column === 'done'),
        native: [] as NativePendingItem[],
      },
    ],
    [filteredTasks, filteredNative],
  );

  const handleSendToMaster = async () => {
    const text = captureText.trim();
    if (!text || sending) return;
    setSending(true);
    setCaptureError(null);
    try {
      await clientStore.sendMasterMessage(text);
      setCaptureText('');
    } catch (err) {
      setCaptureError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  };

  const handleNudge = async () => {
    if (nudging) return;
    setNudgeFeedback(null);
    try {
      const res = await clientStore.nudgeNow();
      const woke = res.wokenSnoozedIds.length + res.wokenWorkerIds.length + res.nudgedTaskIds.length;
      setNudgeFeedback(
        woke > 0
          ? `巡检完成：唤醒 ${woke} 项`
          : res.skipped === 'quiet-hours'
            ? '当前处于免打扰时段'
            : '当前无到期事项',
      );
      window.setTimeout(() => setNudgeFeedback(null), 3500);
    } catch (err) {
      setNudgeFeedback(`巡检失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <div className="ap-board-shell">
      {/* Option A Hero: Promoted Chief Assistant quick-dispatch composer */}
      <div className="ap-hero-wrap">
        <div className="ap-hero-composer">
          <input
            className="ap-hero-input"
            placeholder="对总管助理说一句话：丢个想法、拆多件待办、或口头指定模型/工作区（Enter 发送）…"
            value={captureText}
            onChange={(e) => setCaptureText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSendToMaster();
              }
            }}
          />
          <span className="ap-hero-hint" title="工作区路由模式">
            {autoSelectWorkspace ? '自动选区' : shortPath(settings?.defaultCwd || '~')}
          </span>
          <button
            type="button"
            className="ap-btn ap-btn-primary"
            disabled={sending || !captureText.trim()}
            onClick={() => void handleSendToMaster()}
          >
            <SendIcon size={13} />
            <span>{sending ? '发送中…' : '发给总管'}</span>
          </button>
        </div>

        {captureError && <div className="ap-card-error-text">{captureError}</div>}

        {/* Board Control Strip: DSH-native Workspace Selector + Search + Nudge */}
        <div className="ap-control-bar">
          <div className="ap-control-group">
            <DshSelect
              variant="subtle"
              ariaLabel="按工作区筛选看板"
              leadingIcon={<FolderIcon size={13} />}
              value={selectedWorkspace}
              options={workspaceSelectOptions}
              onChange={(val) => clientStore.setSelectedWorkspace(val)}
            />

            <div className="ap-search-wrap">
              <SearchIcon size={13} />
              <input
                className="ap-search-input"
                placeholder="筛选标题、摘要或路径…"
                value={searchQuery}
                onChange={(e) => clientStore.setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="ap-icon-btn"
                  aria-label="清空搜索"
                  onClick={() => clientStore.setSearchQuery('')}
                >
                  <XIcon size={12} />
                </button>
              )}
            </div>
          </div>

          <div className="ap-control-group">
            {nudgeFeedback && <span className="ap-inline-hint">{nudgeFeedback}</span>}
            <button
              type="button"
              className="ap-btn ap-btn-ghost ap-btn-sm"
              disabled={nudging}
              title="立即运行一次守门员心跳检查（唤醒到期推迟与跟进）"
              onClick={() => void handleNudge()}
            >
              <RefreshIcon size={13} />
              <span>{nudging ? '巡检中…' : '立即巡检'}</span>
            </button>
          </div>
        </div>

      </div>

      {/* 5-Column Auto-Collapsing Kanban Grid */}
      <div className="ap-kanban">
        {columns.map((col) => {
          const nativeSchedules = filteredSchedules.filter(({ item }) => col.key === (item.executionActive ? 'running' : 'later'));
          const total = col.items.length + col.native.length + nativeSchedules.length;
          const collapsed = total === 0;
          return (
            <section
              key={col.key}
              className={`ap-col ${collapsed ? 'collapsed' : 'expanded'}`}
              data-column={col.key}
              data-collapsed={collapsed ? 'true' : 'false'}
              title={collapsed ? `${col.title}（空列自动折叠）` : undefined}
              aria-label={`${col.title} (${total})`}
            >
              <header className="ap-col-head">
                <span className={`ap-dot ${col.dotClass}`} />
                <span className="ap-col-title">{col.title}</span>
                <span className="ap-col-count">{total}</span>
              </header>
              <div className="ap-col-body">
                {col.items.map((t) => (
                  <TaskCard key={t.id} task={t} openSession={openSession} />
                ))}
                {nativeSchedules.map((schedule) => (
                  <NativeScheduleCard key={schedule.item.id} schedule={schedule} openSession={openSession} />
                ))}
                {col.native.map((n) => (
                  <NativePendingCard key={n.sessionId} item={n} openSession={openSession} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
