import { useEffect, useMemo, useState } from 'react';
import { formatRelativeScheduleTime, formatScheduleRule, isOneShotSchedule } from '../../schedule.ts';
import { clientStore, useAutopilotStore } from '../store.ts';
import type { ScheduleCatalogItem } from '../types.ts';
import { DshFilterPills } from './DshPrimitives.tsx';
import {
  ClockIcon,
  ExternalLinkIcon,
  FolderIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RefreshIcon,
  RepeatIcon,
  SearchIcon,
  TrashIcon,
  XIcon,
} from './Icons.tsx';
import { shortPath } from './helpers.ts';

type StatusFilter = 'active' | 'paused' | 'ended' | 'all';

export function AutomationView({
  openSession,
}: {
  openSession: (sessionId: string) => void;
}) {
  const schedules = useAutopilotStore((s) => s.schedules);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cleaningEnded, setCleaningEnded] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    void clientStore.ensureSchedules();
  }, []);

  const counts = useMemo(() => {
    let active = 0;
    let paused = 0;
    let ended = 0;
    for (const item of schedules.items) {
      if (item.status === 'active') active += 1;
      else if (item.status === 'paused') paused += 1;
      else ended += 1;
    }
    return { active, paused, ended, all: schedules.items.length };
  }, [schedules.items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return schedules.items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.prompt.toLowerCase().includes(q) ||
        formatScheduleRule(item).toLowerCase().includes(q) ||
        (item.cwd?.toLowerCase().includes(q) ?? false) ||
        (item.linkedTaskTitle?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [schedules.items, statusFilter, query]);

  const runRowAction = async (id: string, fn: () => Promise<void>, okMsg?: string) => {
    if (busyId) return;
    setBusyId(id);
    setFeedback(null);
    try {
      await fn();
      if (okMsg) setFeedback(okMsg);
    } catch (err) {
      setFeedback(`操作失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleClearEnded = async () => {
    if (cleaningEnded || counts.ended === 0) return;
    if (!window.confirm(`确定清理全部 ${counts.ended} 条已结束的自动化任务吗？`)) return;
    setCleaningEnded(true);
    setFeedback(null);
    try {
      await clientStore.deleteInactiveSchedules();
      setFeedback('已清理所有已结束的自动化任务');
    } catch (err) {
      setFeedback(`清理失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setCleaningEnded(false);
    }
  };

  const resolveSessionId = (item: ScheduleCatalogItem): string | undefined =>
    item.target.kind === 'session' ? item.target.sessionId : item.lastDelivery?.targetSessionId;

  return (
    <div className="ap-auto-page" data-autopilot-automation-view="">
      <div className="ap-auto-content">
        <div className="ap-auto-toolbar">
          <DshFilterPills<StatusFilter>
            ariaLabel="自动化任务状态"
            value={statusFilter}
            onChange={setStatusFilter}
            items={[
              { value: 'active', label: '已开启', count: counts.active },
              { value: 'paused', label: '已暂停', count: counts.paused },
              { value: 'ended', label: '已结束', count: counts.ended },
              { value: 'all', label: '全部', count: counts.all },
            ]}
          />

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {counts.ended > 0 && (statusFilter === 'ended' || statusFilter === 'all') && (
              <button
                type="button"
                className="ap-btn ap-btn-sm ap-btn-ghost"
                disabled={cleaningEnded}
                onClick={() => void handleClearEnded()}
              >
                <TrashIcon size={12} />
                <span>{cleaningEnded ? '清理中…' : '清理已结束'}</span>
              </button>
            )}
            <button
              type="button"
              className="ap-btn ap-btn-sm ap-btn-ghost"
              disabled={schedules.loading}
              onClick={() => void clientStore.refreshSchedules()}
            >
              <RefreshIcon size={12} />
              <span>刷新</span>
            </button>
          </div>
        </div>

        <div className="ap-auto-search">
          <SearchIcon size={14} />
          <input
            className="ap-search-input"
            aria-label="搜索自动化任务"
            placeholder="搜索自动化任务"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className="ap-icon-btn"
              aria-label="清空搜索"
              onClick={() => setQuery('')}
            >
              <XIcon size={13} />
            </button>
          )}
        </div>

        {!schedules.available && (
          <div className="ap-banner" role="alert">
            当前环境未启用 DSH 原生 <code>dsh-schedule</code> 调度服务，无法管理自动化定时任务。
          </div>
        )}

        {schedules.error && (
          <div className="ap-card-error-text" role="alert">
            <span>无法加载自动化任务：{schedules.error}</span>
            <button
              type="button"
              className="ap-btn ap-btn-sm"
              style={{ marginLeft: 'auto' }}
              onClick={() => void clientStore.refreshSchedules()}
            >
              重试
            </button>
          </div>
        )}

        {feedback && <div className="ap-inline-notice">{feedback}</div>}

        {schedules.loading && schedules.items.length === 0 ? (
          <div className="ap-auto-empty">正在加载自动化任务…</div>
        ) : filtered.length === 0 ? (
          <div className="ap-auto-empty">
            <div>
              {query.trim()
                ? '没有匹配的自动化任务'
                : statusFilter === 'active'
                  ? '没有已开启的自动化任务'
                  : statusFilter === 'paused'
                    ? '没有已暂停的自动化任务'
                    : statusFilter === 'ended'
                      ? '没有已结束的自动化任务'
                      : '还没有自动化任务，在会话中或看板创建的定时任务会显示在这里'}
            </div>
            {schedules.available && !query.trim() && (
              <button
                type="button"
                className="ap-btn ap-btn-primary"
                onClick={() => clientStore.setCreateModalOpen(true, 'once')}
              >
                <PlusIcon size={13} />
                <span>新建自动化任务</span>
              </button>
            )}
          </div>
        ) : (
          <div className="ap-auto-list" role="list" aria-label="自动化任务列表">
            {filtered.map((item) => {
              const oneShot = isOneShotSchedule(item);
              const ruleLabel = formatScheduleRule(item);
              const nextLabel =
                item.status === 'active'
                  ? `下次计划时间：${formatRelativeScheduleTime(item.scheduledAt)}`
                  : item.status === 'paused'
                    ? '已暂停'
                    : '已结束';
              const sessionId = resolveSessionId(item);
              const isBusy = busyId === item.id;
              return (
                <div
                  key={item.id}
                  role="listitem"
                  className="ap-auto-row"
                  data-automation-item={item.id}
                  onClick={() => clientStore.openScheduleDrawer(item.id)}
                >
                  <div className="ap-auto-tile">
                    {oneShot ? <ClockIcon size={16} /> : <RepeatIcon size={16} />}
                  </div>

                  <div className="ap-auto-body">
                    <div className="ap-auto-title-line">
                      <span className="ap-auto-title">{item.title}</span>
                      {item.executionActive && (
                        <span className="ap-status-chip ap-status-running">执行中</span>
                      )}
                      {item.linkedTaskId ? (
                        <span className="ap-status-chip ap-status-source">已绑定看板</span>
                      ) : (
                        <span className="ap-status-chip">原生定时</span>
                      )}
                      {item.cwd && (
                        <span className="ap-pill" title={item.cwd}>
                          <FolderIcon size={11} />
                          <span>{shortPath(item.cwd)}</span>
                        </span>
                      )}
                    </div>
                    <div className="ap-auto-sub">
                      {ruleLabel} · {nextLabel}
                    </div>
                  </div>

                  <div className="ap-auto-actions" onClick={(e) => e.stopPropagation()}>
                    {!item.linkedTaskId && (
                      <button
                        type="button"
                        className="ap-btn ap-btn-sm ap-btn-ghost"
                        disabled={isBusy}
                        onClick={() =>
                          void runRowAction(item.id, async () => {
                            await clientStore.adoptSchedule(item.id);
                          }, `已将「${item.title}」纳入看板`)
                        }
                      >
                        纳入看板
                      </button>
                    )}
                    {item.status !== 'ended' && (
                      <>
                        <button
                          type="button"
                          className="ap-btn ap-btn-sm ap-btn-ghost"
                          disabled={isBusy || Boolean(item.executionActive)}
                          title="立即执行"
                          onClick={() =>
                            void runRowAction(
                              item.id,
                              () => clientStore.runScheduleNow(item.id),
                              `已触发「${item.title}」立即执行`,
                            )
                          }
                        >
                          <PlayIcon size={12} />
                        </button>
                        <button
                          type="button"
                          className="ap-btn ap-btn-sm ap-btn-ghost"
                          disabled={isBusy}
                          title={item.status === 'paused' ? '恢复任务' : '暂停任务'}
                          onClick={() =>
                            void runRowAction(
                              item.id,
                              () => clientStore.toggleScheduleActive(item.id, item.status === 'paused', item.updatedAt),
                              item.status === 'paused' ? '已恢复任务' : '已暂停任务',
                            )
                          }
                        >
                          {item.status === 'paused' ? <PlayIcon size={12} /> : <PauseIcon size={12} />}
                          <span>{item.status === 'paused' ? '恢复' : '暂停'}</span>
                        </button>
                      </>
                    )}
                    {sessionId && (
                      <button
                        type="button"
                        className="ap-btn ap-btn-sm ap-btn-ghost"
                        title="查看会话"
                        onClick={() => openSession(sessionId)}
                      >
                        <ExternalLinkIcon size={12} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="ap-btn ap-btn-sm ap-btn-danger"
                      disabled={isBusy}
                      title="删除任务"
                      onClick={() => {
                        if (!window.confirm(`确定删除自动化任务「${item.title}」吗？`)) return;
                        void runRowAction(item.id, () => clientStore.deleteSchedule(item.id, item.updatedAt));
                      }}
                    >
                      <TrashIcon size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
