import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildScheduleTimingPayload,
  COMMON_TIMEZONES,
  formatRelativeScheduleTime,
  formatScheduleRule,
  scheduleToFormDraft,
  WEEKDAY_LABELS,
  type ScheduleFormDraft,
  type ScheduleFrequencyKind,
} from '../../schedule.ts';
import * as api from '../api.ts';
import { clientStore, useAutopilotStore } from '../store.ts';
import type { ScheduleCatalogItem, ScheduleDeliveryHistoryResult, ScheduleDeliveryRecord } from '../types.ts';
import { DshFormCard, DshFormRow, DshSelect, type DshSelectOption } from './DshPrimitives.tsx';
import {
  ClockIcon,
  ExternalLinkIcon,
  KanbanIcon,
  PauseIcon,
  PlayIcon,
  RefreshIcon,
  TrashIcon,
  XIcon,
} from './Icons.tsx';
import { formatCompactTime, shortPath } from './helpers.ts';

type DetailTab = 'rule' | 'history';

const FREQUENCY_OPTIONS: DshSelectOption[] = [
  { value: 'once', label: '仅一次' },
  { value: 'minutely', label: '每分钟' },
  { value: 'hourly', label: '每小时' },
  { value: 'daily', label: '每天' },
  { value: 'weekly', label: '每周' },
  { value: 'monthly', label: '每月' },
  { value: 'cron', label: 'Cron 表达式' },
  { value: 'rrule', label: '自定义 RRULE' },
];

export function ScheduleDetailDrawer({
  scheduleId,
  openSession,
}: {
  scheduleId: string;
  openSession: (sessionId: string) => void;
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const schedules = useAutopilotStore((s) => s.schedules);
  const catalog = useAutopilotStore((s) => s.catalog);

  const item: ScheduleCatalogItem | undefined = useMemo(() => {
    const fromFull = schedules.items.find((s) => s.id === scheduleId);
    if (fromFull) return fromFull;
    const fromSnap = snapshot?.nativeSchedules.find((s) => s.id === scheduleId);
    return fromSnap ? { ...fromSnap } : undefined;
  }, [schedules.items, snapshot?.nativeSchedules, scheduleId]);

  const [tab, setTab] = useState<DetailTab>('rule');
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [targetMode, setTargetMode] = useState<'keep' | 'new_once' | 'new'>('keep');
  const [cwd, setCwd] = useState('');
  const [draft, setDraft] = useState<ScheduleFormDraft>(() => ({
    frequency: 'once',
    date: '',
    time: '09:00:00',
    timeZone: 'Asia/Shanghai',
    interval: 1,
    weekdays: [1, 2, 3, 4, 5],
    monthDay: 1,
    cronExpr: '0 9 * * 1-5',
    rruleText: '',
  }));

  const initialDraft = useRef<ScheduleFormDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [history, setHistory] = useState<ScheduleDeliveryHistoryResult | null>(null);
  const [historyRecords, setHistoryRecords] = useState<ScheduleDeliveryRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setTitle(item.title);
    setPrompt(item.prompt);
    setTargetMode(
      item.target.kind === 'session' ? 'keep' : item.target.kind === 'new_once' ? 'new_once' : 'new',
    );
    setCwd(
      item.cwd ??
        (item.target.kind !== 'session' ? item.target.create?.cwd ?? '' : '') ??
        snapshot?.defaultCwd ??
        '',
    );
    initialDraft.current = scheduleToFormDraft(item);
    setDraft(initialDraft.current);
    setNotice(null);
    setError(null);
  }, [item?.id, item?.updatedAt]);

  const loadHistory = async (before?: string) => {
    if (!item) return;
    setLoadingHistory(true);
    setHistoryError(null);
    try {
      const res = await api.fetchScheduleHistory(item.id, 20, before);
      const page = res.history;
      const incoming = page.records ?? page.items ?? [];
      setHistory(page);
      setHistoryRecords((prev) => (before ? [...prev, ...incoming] : [...incoming]));
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (tab === 'history' && item) {
      void loadHistory();
    }
  }, [tab, item?.id]);

  const workspaceOptions = useMemo<DshSelectOption[]>(() => {
    const map = new Map<string, string>();
    const add = (path?: string, label?: string) => {
      if (!path?.trim()) return;
      if (!map.has(path)) {
        map.set(path, label && label !== path ? `${label} (${shortPath(path)})` : shortPath(path));
      }
    };
    if (cwd) add(cwd);
    for (const w of snapshot?.workspaces ?? []) add(w.path, w.title);
    for (const w of catalog?.workspaces ?? []) add(w.path, w.title);
    if (snapshot?.defaultCwd) add(snapshot.defaultCwd);
    return [...map.entries()].map(([value, label]) => ({ value, label, description: value }));
  }, [cwd, snapshot, catalog]);

  const timezoneOptions = useMemo<DshSelectOption[]>(() => {
    const list: DshSelectOption[] = COMMON_TIMEZONES.map((z) => ({ value: z.value, label: z.label }));
    if (draft.timeZone && !list.some((z) => z.value === draft.timeZone)) {
      list.unshift({ value: draft.timeZone, label: draft.timeZone });
    }
    return list;
  }, [draft.timeZone]);

  if (!item) return null;

  const sessionId =
    item.target.kind === 'session' ? item.target.sessionId : item.lastDelivery?.targetSessionId;
  const targetOptions: DshSelectOption[] = [
    ...(item.target.kind === 'session'
      ? [
          {
            value: 'keep',
            label: item.isMasterTarget ? '总管助理会话' : '当前关联会话',
            description: item.target.sessionId,
          },
        ]
      : []),
    { value: 'new_once', label: '新建会话并复用', description: '首次运行时创建，之后沿用这个会话' },
    { value: 'new', label: '每次新建会话', description: '每次运行都创建独立会话' },
  ];

  const toggleWeekday = (num: number) => {
    setDraft((prev) => {
      const next = prev.weekdays.includes(num)
        ? prev.weekdays.filter((d) => d !== num)
        : [...prev.weekdays, num].sort((a, b) => a - b);
      return { ...prev, weekdays: next.length ? next : prev.weekdays };
    });
  };

  const runAction = async (fn: () => Promise<void>, okMsg?: string) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      await fn();
      if (okMsg) setNotice(okMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async () => {
    if (!title.trim() || !prompt.trim()) {
      setError('请填写自动化任务名称和内容');
      return;
    }
    await runAction(async () => {
      const timingChanged = JSON.stringify(draft) !== JSON.stringify(initialDraft.current);
      const targetPatch =
        item.linkedTaskId || targetMode === 'keep' ||
        (targetMode === item.target.kind && cwd === (item.target.create.cwd ?? ''))
          ? undefined
          : targetMode === 'new_once'
            ? { kind: 'new_once', create: cwd ? { cwd } : {} }
            : { kind: 'new', create: cwd ? { cwd } : {} };
      await clientStore.updateSchedule(item.id, {
        patch: {
          title: title.trim(),
          prompt: prompt.trim(),
          ...(timingChanged ? { timing: buildScheduleTimingPayload(draft).timing } : {}),
          ...(targetPatch ? { target: targetPatch } : {}),
        },
        ...(item.updatedAt ? { expectedUpdatedAt: item.updatedAt } : {}),
      });
    }, '自动化任务已保存');
  };

  return (
    <div
      className="ap-drawer-backdrop"
      data-autopilot-schedule-drawer=""
      onClick={(e) => {
        if (e.target === e.currentTarget) clientStore.openScheduleDrawer(null);
      }}
    >
      <aside className="ap-drawer" aria-label="自动化任务详情">
        <header className="ap-drawer-head">
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 16, fontWeight: 500 }}>{item.title}</strong>
              <span className={`ap-status-chip${item.linkedTaskId ? ' ap-status-source' : ''}`}>
                {item.linkedTaskId ? '已绑定看板' : '原生定时'}
              </span>
              <span
                className={`ap-status-chip${
                  item.executionActive
                    ? ' ap-status-running'
                    : item.status === 'active'
                      ? ' ap-status-triage'
                      : ''
                }`}
              >
                {item.executionActive
                  ? '执行中'
                  : item.status === 'active'
                    ? '已开启'
                    : item.status === 'paused'
                      ? '已暂停'
                      : '已结束'}
              </span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--dsw-alias-label-tertiary, gray)' }}>
              {formatScheduleRule(item)}
              {item.status === 'active' && ` · 下次计划时间：${formatRelativeScheduleTime(item.scheduledAt)}`}
            </div>
          </div>

          <button
            type="button"
            className="ap-icon-btn"
            aria-label="关闭详情"
            onClick={() => clientStore.openScheduleDrawer(null)}
          >
            <XIcon size={15} />
          </button>
        </header>

        <div style={{ padding: '10px 18px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div className="ap-segmented" role="tablist" aria-label="自动化任务视图">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'rule'}
              className={`ap-seg-btn${tab === 'rule' ? ' active' : ''}`}
              onClick={() => setTab('rule')}
            >
              规则与编辑
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'history'}
              className={`ap-seg-btn${tab === 'history' ? ' active' : ''}`}
              onClick={() => setTab('history')}
            >
              任务运行记录
            </button>
          </div>

          <div style={{ display: 'inline-flex', gap: 6 }}>
            {item.linkedTaskId ? (
              <button
                type="button"
                className="ap-btn ap-btn-sm"
                onClick={() => clientStore.openTaskDrawer(item.linkedTaskId!)}
              >
                <KanbanIcon size={12} />
                <span>打开看板任务</span>
              </button>
            ) : (
              <button
                type="button"
                className="ap-btn ap-btn-sm ap-btn-brand"
                disabled={busy}
                onClick={() =>
                  void runAction(async () => {
                    await clientStore.adoptSchedule(item.id);
                  })
                }
              >
                <KanbanIcon size={12} />
                <span>纳入看板</span>
              </button>
            )}
          </div>
        </div>

        <div className="ap-drawer-body">
          {notice && <div className="ap-inline-notice">{notice}</div>}
          {error && <div className="ap-card-error-text" role="alert">{error}</div>}

          {tab === 'rule' ? (
            <>
              {/* Quick lifecycle actions */}
              <div className="ap-pills">
                {item.status !== 'ended' && (
                  <>
                    <button
                      type="button"
                      className="ap-btn ap-btn-sm"
                      disabled={busy || Boolean(item.executionActive)}
                      onClick={() =>
                        void runAction(() => clientStore.runScheduleNow(item.id), '已触发立即执行')
                      }
                    >
                      <PlayIcon size={12} />
                      <span>立即执行</span>
                    </button>
                    <button
                      type="button"
                      className="ap-btn ap-btn-sm"
                      disabled={busy}
                      onClick={() =>
                        void runAction(
                          () => clientStore.toggleScheduleActive(item.id, item.status === 'paused', item.updatedAt),
                          item.status === 'paused' ? '已恢复任务' : '已暂停任务',
                        )
                      }
                    >
                      {item.status === 'paused' ? <PlayIcon size={12} /> : <PauseIcon size={12} />}
                      <span>{item.status === 'paused' ? '恢复任务' : '暂停任务'}</span>
                    </button>
                  </>
                )}
                {sessionId && (
                  <button
                    type="button"
                    className="ap-btn ap-btn-sm"
                    onClick={() => {
                      clientStore.openScheduleDrawer(null);
                      openSession(sessionId);
                    }}
                  >
                    <ExternalLinkIcon size={12} />
                    <span>查看会话</span>
                  </button>
                )}
                <button
                  type="button"
                  className="ap-btn ap-btn-sm ap-btn-danger"
                  style={{ marginLeft: 'auto' }}
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm(`确定删除自动化任务「${item.title}」吗？`)) return;
                    void runAction(() => clientStore.deleteSchedule(item.id, item.updatedAt));
                  }}
                >
                  <TrashIcon size={12} />
                  <span>删除</span>
                </button>
              </div>

              <div className="ap-field">
                <label className="ap-label">自动化任务名称</label>
                <input
                  className="ap-input"
                  value={title}
                  placeholder="例如：每日阅读摘要"
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="ap-field">
                <label className="ap-label">自动化任务内容</label>
                <textarea
                  className="ap-textarea"
                  rows={4}
                  value={prompt}
                  placeholder="说明任务内容和预期结果"
                  onChange={(e) => setPrompt(e.target.value)}
                />
              </div>

              <DshFormCard>
                <DshFormRow label="执行位置">
                  <DshSelect
                    variant="row"
                    align="end"
                    ariaLabel="执行位置"
                    disabled={Boolean(item.linkedTaskId)}
                    value={targetMode}
                    options={targetOptions}
                    onChange={(val) => setTargetMode(val as 'keep' | 'new_once' | 'new')}
                  />
                </DshFormRow>
                {!item.linkedTaskId && targetMode !== 'keep' && (
                  <DshFormRow label="关联工作区">
                    <DshSelect
                      variant="row"
                      align="end"
                      ariaLabel="关联工作区"
                      value={cwd}
                      options={workspaceOptions}
                      onChange={setCwd}
                    />
                  </DshFormRow>
                )}
              </DshFormCard>

              <DshFormCard title="运行时间">
                <DshFormRow label="重复">
                  <DshSelect
                    variant="row"
                    align="end"
                    ariaLabel="重复频率"
                    value={draft.frequency}
                    options={FREQUENCY_OPTIONS}
                    onChange={(val) => setDraft((prev) => ({ ...prev, frequency: val as ScheduleFrequencyKind }))}
                  />
                </DshFormRow>

                {(draft.frequency === 'minutely' ||
                  draft.frequency === 'hourly' ||
                  draft.frequency === 'daily' ||
                  draft.frequency === 'weekly' ||
                  draft.frequency === 'monthly') && (
                  <DshFormRow
                    label="重复间隔"
                    description={
                      draft.frequency === 'minutely'
                        ? '分钟'
                        : draft.frequency === 'hourly'
                          ? '小时'
                          : draft.frequency === 'daily'
                            ? '天'
                            : draft.frequency === 'weekly'
                              ? '周'
                              : '月'
                    }
                  >
                    <input
                      type="number"
                      min={1}
                      className="ap-row-input"
                      style={{ width: 76 }}
                      value={draft.interval}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, interval: Math.max(1, Number(e.target.value) || 1) }))
                      }
                    />
                  </DshFormRow>
                )}

                {draft.frequency === 'once' && (
                  <DshFormRow label="日期">
                    <input
                      type="date"
                      className="ap-row-input"
                      value={draft.date}
                      onChange={(e) => setDraft((prev) => ({ ...prev, date: e.target.value }))}
                    />
                  </DshFormRow>
                )}

                {draft.frequency === 'weekly' && (
                  <DshFormRow label="重复星期">
                    <div className="ap-pills">
                      {WEEKDAY_LABELS.map((w) => (
                        <button
                          key={w.num}
                          type="button"
                          className={`ap-btn ap-btn-sm${draft.weekdays.includes(w.num) ? ' ap-btn-brand' : ''}`}
                          onClick={() => toggleWeekday(w.num)}
                        >
                          {w.label}
                        </button>
                      ))}
                    </div>
                  </DshFormRow>
                )}

                {draft.frequency === 'monthly' && (
                  <DshFormRow label="每月日期">
                    <input
                      type="number"
                      min={1}
                      max={31}
                      className="ap-row-input"
                      style={{ width: 76 }}
                      value={draft.monthDay}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          monthDay: Math.max(1, Math.min(31, Number(e.target.value) || 1)),
                        }))
                      }
                    />
                  </DshFormRow>
                )}

                {(draft.frequency === 'once' ||
                  draft.frequency === 'daily' ||
                  draft.frequency === 'weekly' ||
                  draft.frequency === 'monthly') && (
                  <DshFormRow label="时间">
                    <input
                      type="time"
                      step="1"
                      className="ap-row-input"
                      value={draft.time}
                      onChange={(e) => setDraft((prev) => ({ ...prev, time: e.target.value }))}
                    />
                  </DshFormRow>
                )}

                {draft.frequency === 'cron' && (
                  <DshFormRow label="Cron 表达式">
                    <input
                      className="ap-row-input"
                      style={{ width: 170 }}
                      placeholder="0 9 * * 1-5"
                      value={draft.cronExpr}
                      onChange={(e) => setDraft((prev) => ({ ...prev, cronExpr: e.target.value }))}
                    />
                  </DshFormRow>
                )}

                {draft.frequency === 'rrule' && (
                  <div style={{ padding: '8px 0' }}>
                    <textarea
                      className="ap-textarea"
                      rows={3}
                      style={{ width: '100%' }}
                      value={draft.rruleText}
                      onChange={(e) => setDraft((prev) => ({ ...prev, rruleText: e.target.value }))}
                    />
                  </div>
                )}

                {draft.frequency !== 'minutely' && draft.frequency !== 'hourly' && draft.frequency !== 'rrule' && (
                  <DshFormRow label="时区">
                    <DshSelect
                      variant="row"
                      align="end"
                      searchable
                      ariaLabel="时区"
                      value={draft.timeZone}
                      options={timezoneOptions}
                      onChange={(val) => setDraft((prev) => ({ ...prev, timeZone: val }))}
                    />
                  </DshFormRow>
                )}
              </DshFormCard>
            </>
          ) : (
            <div className="ap-drawer-sec">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="ap-drawer-sec-title">
                  <ClockIcon size={13} />
                  <span>历史运行记录</span>
                </span>
                <button
                  type="button"
                  className="ap-btn ap-btn-sm ap-btn-ghost"
                  disabled={loadingHistory}
                  onClick={() => void loadHistory()}
                >
                  <RefreshIcon size={12} />
                  <span>刷新</span>
                </button>
              </div>

              {historyError && (
                <div className="ap-card-error-text" role="alert">
                  {historyError}
                </div>
              )}

              {loadingHistory && historyRecords.length === 0 ? (
                <div className="ap-empty-hint">正在加载任务运行记录…</div>
              ) : historyRecords.length === 0 ? (
                <div className="ap-empty-hint">暂无任务运行记录。</div>
              ) : (
                <div className="ap-tail-list">
                  {historyRecords.map((rec, idx) => (
                    <div key={rec.messageId ?? rec.id ?? idx} className="ap-tail-item">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <span className="ap-tail-role" style={{ marginBottom: 0 }}>
                          {rec.deliveredAt
                            ? `执行于 ${formatCompactTime(rec.deliveredAt)}`
                            : rec.scheduledAt
                              ? `计划于 ${formatCompactTime(rec.scheduledAt)}`
                              : `记录 #${idx + 1}`}
                          {rec.status
                            ? ` · ${
                                ({
                                  delivered: '已投递',
                                  succeeded: '已投递',
                                  failed: '投递失败',
                                  skipped: '已跳过',
                                  missed: '已错过',
                                  running: '执行中',
                                } as Record<string, string>)[rec.status] ?? rec.status
                              }`
                            : ''}
                        </span>
                        {rec.targetSessionId && (
                          <button
                            type="button"
                            className="ap-btn ap-btn-sm ap-btn-ghost"
                            onClick={() => {
                              clientStore.openScheduleDrawer(null);
                              openSession(rec.targetSessionId!);
                            }}
                          >
                            <ExternalLinkIcon size={11} />
                            <span>查看会话</span>
                          </button>
                        )}
                      </div>
                      {rec.error && <div className="ap-card-error-text" style={{ marginTop: 6 }}>{rec.error}</div>}
                      {rec.summary && <div className="ap-tail-text" style={{ marginTop: 4 }}>{rec.summary}</div>}
                    </div>
                  ))}
                </div>
              )}

              {history?.nextBefore && (
                <button
                  type="button"
                  className="ap-btn ap-btn-sm"
                  disabled={loadingHistory}
                  onClick={() => void loadHistory(history.nextBefore)}
                >
                  加载更多
                </button>
              )}

              {history?.retention && (
                <div className="ap-empty-hint">
                  保留规则：每个任务最多保留近 {history.retention.days ?? 30} 天内的{' '}
                  {history.retention.maxRecords ?? history.retention.records ?? 100} 条运行记录。
                </div>
              )}
            </div>
          )}
        </div>

        {tab === 'rule' && item.status !== 'ended' && (
          <footer className="ap-drawer-foot">
            <button
              type="button"
              className="ap-btn ap-btn-ghost"
              disabled={busy}
              onClick={() => clientStore.openScheduleDrawer(null)}
            >
              放弃
            </button>
            <button
              type="button"
              className="ap-btn ap-btn-primary"
              disabled={busy || !title.trim() || !prompt.trim()}
              onClick={() => void handleSave()}
            >
              {busy ? '保存中…' : '保存修改'}
            </button>
          </footer>
        )}
      </aside>
    </div>
  );
}
