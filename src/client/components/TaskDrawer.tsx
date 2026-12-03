import { useEffect, useMemo, useState } from 'react';
import * as api from '../api.ts';
import { clientStore, useAutopilotStore } from '../store.ts';
import type { TranscriptTurn } from '../types.ts';
import {
  CheckIcon,
  ClockIcon,
  ExternalLinkIcon,
  MessageIcon,
  PlayIcon,
  RepeatIcon,
  SendIcon,
  SparklesIcon,
  TrashIcon,
  XIcon,
} from './Icons.tsx';
import {
  decodeModelKey,
  encodeModelKey,
  formatCompactTime,
  formatScheduleRule,
  formatTaskStatusLabel,
  shortPath,
} from './helpers.ts';

export function TaskDrawer({
  taskId,
  openSession,
}: {
  taskId: string;
  openSession: (sessionId: string) => void;
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const catalog = useAutopilotStore((s) => s.catalog);
  const schedules = useAutopilotStore((s) => s.schedules);

  const task = snapshot?.tasks.find((t) => t.id === taskId);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [cwd, setCwd] = useState('');
  const [priority, setPriority] = useState(0);
  const [modelKey, setModelKey] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [deadline, setDeadline] = useState('');

  const [replyText, setReplyText] = useState('');
  const [turns, setTurns] = useState<TranscriptTurn[]>([]);
  const [loadingTail, setLoadingTail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description ?? '');
    setCwd(task.cwd);
    setPriority(task.priority ?? 0);
    setModelKey(encodeModelKey(task.model));
    setSkillsText((task.skills ?? []).join(', '));
    setDeadline(task.deadline ?? '');
    setNotice(null);
  }, [task?.id, task?.updatedAt]);

  useEffect(() => {
    if (!task || task.column === 'triage') {
      setTurns([]);
      return;
    }
    let cancelled = false;
    setLoadingTail(true);
    api
      .fetchTaskTail(task.id, 6)
      .then((res) => {
        if (!cancelled) setTurns(res.turns ?? []);
      })
      .catch(() => {
        if (!cancelled) setTurns([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingTail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [task?.id, task?.updatedAt, task?.column]);

  const workspaceOptions = useMemo(() => {
    const set = new Set<string>();
    if (task?.cwd) set.add(task.cwd);
    for (const w of snapshot?.workspaces ?? []) if (w.path) set.add(w.path);
    for (const w of catalog?.workspaces ?? []) if (w.path) set.add(w.path);
    return [...set];
  }, [task?.cwd, snapshot?.workspaces, catalog?.workspaces]);

  if (!task) return null;

  const boundNativeSchedule = task.schedule?.scheduleId
    ? schedules.items.find((s) => s.id === task.schedule?.scheduleId)
    : undefined;

  const isRecurring = task.schedule?.mode === 'recurring' && !task.schedule.paused;

  const run = async (fn: () => Promise<void>, feedback?: string) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await fn();
      if (feedback) setNotice(feedback);
    } catch (err) {
      setNotice(`操作失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMeta = async () => {
    const model = modelKey ? decodeModelKey(modelKey) : undefined;
    const skills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await run(async () => {
      await clientStore.updateTask(task.id, {
        title: title.trim() || task.title,
        description: description.trim() || undefined,
        cwd: cwd.trim() || task.cwd,
        priority,
        ...(model ? { model } : {}),
        skills,
        deadline: deadline.trim() || undefined,
      });
    }, '属性已保存（0 Token）');
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = replyText.trim();
    if (!text) return;
    await run(async () => {
      await clientStore.replyToTask(task.id, text);
      setReplyText('');
    }, '已发送至子会话');
  };

  const handleDelete = async () => {
    if (!window.confirm(`确定删除任务「${task.title}」吗？`)) return;
    await run(async () => {
      if (boundNativeSchedule) {
        await clientStore.deleteSchedule(boundNativeSchedule.id, boundNativeSchedule.updatedAt).catch(() => {});
      }
      await clientStore.deleteTask(task.id);
    });
  };

  return (
    <div
      className="ap-drawer-backdrop"
      data-autopilot-task-drawer=""
      onClick={(e) => {
        if (e.target === e.currentTarget) clientStore.openTaskDrawer(null);
      }}
    >
      <aside className="ap-drawer" aria-label="任务详情抽屉">
        {/* Sticky Drawer Header */}
        <header className="ap-drawer-head">
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <input
              className="ap-drawer-title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label="任务标题"
            />
            <div className="ap-pills">
              <span className={`ap-status-chip ap-status-${task.column}`}>
                {formatTaskStatusLabel(task)}
              </span>
              <span className="ap-pill">{task.id}</span>
              <span className="ap-pill" title={task.cwd}>{shortPath(task.cwd)}</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
            {task.column !== 'triage' && (
              <button
                type="button"
                className="ap-btn ap-btn-sm ap-btn-ghost"
                onClick={() => {
                  clientStore.openTaskDrawer(null);
                  openSession(task.sessionId);
                }}
              >
                <ExternalLinkIcon size={12} />
                <span>会话</span>
              </button>
            )}
            <button
              type="button"
              className="ap-icon-btn"
              aria-label="关闭抽屉"
              onClick={() => clientStore.openTaskDrawer(null)}
            >
              <XIcon size={15} />
            </button>
          </div>
        </header>

        <div className="ap-drawer-body">
          {notice && <div className="ap-inline-notice">{notice}</div>}

          {/* Quick lifecycle & Triage actions */}
          <div className="ap-drawer-sec">
            <div className="ap-drawer-sec-title">状态流转</div>
            <div className="ap-pills">
              {(task.column === 'triage' || task.column === 'later') && (
                <button
                  type="button"
                  className="ap-btn ap-btn-sm ap-btn-primary"
                  disabled={busy}
                  onClick={() => void run(() => clientStore.wakeTaskNow(task.id), '已启动子会话')}
                >
                  <PlayIcon size={11} />
                  <span>立即启动</span>
                </button>
              )}
              {task.column !== 'triage' && task.column !== 'done' && (
                <button
                  type="button"
                  className="ap-btn ap-btn-sm"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await clientStore.updateTask(task.id, { status: 'triage', attention: false });
                    }, '已退回分诊列')
                  }
                >
                  退回分诊
                </button>
              )}
              {task.column !== 'done' && (
                <button
                  type="button"
                  className="ap-btn ap-btn-sm"
                  disabled={busy}
                  onClick={() => void run(() => clientStore.completeTaskWithUndo(task))}
                >
                  <CheckIcon size={11} />
                  <span>{isRecurring ? '本次已阅（回排期）' : '标记完成'}</span>
                </button>
              )}
              {isRecurring && (
                <button
                  type="button"
                  className="ap-btn ap-btn-sm"
                  disabled={busy}
                  onClick={() => void run(() => clientStore.completeTaskWithUndo(task, true), '已彻底归档')}
                >
                  彻底归档
                </button>
              )}
              <button
                type="button"
                className="ap-btn ap-btn-sm ap-btn-danger"
                style={{ marginLeft: 'auto' }}
                disabled={busy}
                onClick={() => void handleDelete()}
              >
                <TrashIcon size={11} />
                <span>删除</span>
              </button>
            </div>

            {task.column === 'triage' && (
              <div className="ap-triage-bar">
                <span style={{ fontSize: 12 }}>分诊协作：</span>
                <button
                  type="button"
                  className="ap-btn ap-btn-sm"
                  disabled={busy}
                  onClick={() => void run(() => clientStore.triageAssistTask(task, 'specify'), '已请总管细化此卡片')}
                >
                  <SparklesIcon size={12} />
                  <span>请总管细化 (Specify)</span>
                </button>
                <button
                  type="button"
                  className="ap-btn ap-btn-sm"
                  disabled={busy}
                  onClick={() => void run(() => clientStore.triageAssistTask(task, 'decompose'), '已请总管拆解为子任务')}
                >
                  <SparklesIcon size={12} />
                  <span>请总管拆解 (Decompose)</span>
                </button>
              </div>
            )}
          </div>

          {/* Bound Schedule / Snooze Control (replaces standalone SchedulesTab) */}
          {(task.schedule || task.snoozedUntil) && (
            <div className="ap-drawer-sec">
              <div className="ap-drawer-sec-title">
                {task.schedule?.mode === 'recurring' ? <RepeatIcon size={12} /> : <ClockIcon size={12} />}
                <span>时间绑定与自动化</span>
              </div>
              <div className="ap-subpanel">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <strong>
                    {boundNativeSchedule
                      ? formatScheduleRule(boundNativeSchedule)
                      : task.schedule?.summary || '一次性定时唤醒'}
                  </strong>
                  <span style={{ opacity: 0.72 }}>
                    {boundNativeSchedule
                      ? boundNativeSchedule.status === 'paused'
                        ? '已暂停'
                        : `下次：${formatCompactTime(boundNativeSchedule.scheduledAt)}`
                      : task.snoozedUntil
                        ? `到期：${formatCompactTime(task.snoozedUntil)}`
                        : task.schedule?.nextRunAt
                          ? `下次：${formatCompactTime(task.schedule.nextRunAt)}`
                          : ''}
                  </span>
                </div>

                {boundNativeSchedule && (
                  <div className="ap-pills">
                    <button
                      type="button"
                      className="ap-btn ap-btn-sm ap-btn-primary"
                      disabled={busy}
                      onClick={() =>
                        void run(() => clientStore.runScheduleNow(boundNativeSchedule.id), '已触发立即运行一次')
                      }
                    >
                      <PlayIcon size={11} />
                      <span>立即运行一次</span>
                    </button>
                    <button
                      type="button"
                      className="ap-btn ap-btn-sm"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          const nextActive = boundNativeSchedule.status === 'paused';
                          await clientStore.toggleScheduleActive(
                            boundNativeSchedule.id,
                            nextActive,
                            boundNativeSchedule.updatedAt,
                          );
                          await clientStore.updateTask(task.id, {
                            schedule: { ...task.schedule!, paused: !nextActive },
                          });
                        }, boundNativeSchedule.status === 'paused' ? '已恢复周期调度' : '已暂停周期调度')
                      }
                    >
                      {boundNativeSchedule.status === 'paused' ? '恢复调度' : '暂停调度'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Editable Description & Properties */}
          <div className="ap-drawer-sec">
            <div className="ap-drawer-sec-title">描述与属性</div>
            <textarea
              className="ap-textarea"
              rows={4}
              placeholder="补充 Markdown 任务描述、上下文线索或验收要求…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />

            <div className="ap-grid-2">
              <div className="ap-field">
                <label className="ap-label">工作区</label>
                <select className="ap-select" value={cwd} onChange={(e) => setCwd(e.target.value)}>
                  {workspaceOptions.map((w) => (
                    <option key={w} value={w}>
                      {shortPath(w)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ap-field">
                <label className="ap-label">优先级</label>
                <select
                  className="ap-select"
                  value={priority}
                  onChange={(e) => setPriority(Number(e.target.value))}
                >
                  <option value={0}>普通</option>
                  <option value={1}>较高 (P1)</option>
                  <option value={2}>紧急 (P2)</option>
                </select>
              </div>
              <div className="ap-field">
                <label className="ap-label">模型</label>
                <select className="ap-select" value={modelKey} onChange={(e) => setModelKey(e.target.value)}>
                  <option value="">跟随默认</option>
                  {(catalog?.models?.groups ?? []).map((g) => (
                    <optgroup key={g.id} label={g.name || g.id}>
                      {g.models.map((m) => (
                        <option key={`${g.id}/${m.id}`} value={`${g.id}/${m.id}`}>
                          {g.id}/{m.id}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div className="ap-field">
                <label className="ap-label">技能（逗号分隔）</label>
                <input
                  className="ap-input"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="ap-btn ap-btn-sm ap-btn-primary"
                disabled={busy}
                onClick={() => void handleSaveMeta()}
              >
                保存修改 (0 Token)
              </button>
            </div>
          </div>

          {/* Deliverables */}
          {task.deliverables && task.deliverables.length > 0 && (
            <div className="ap-drawer-sec">
              <div className="ap-drawer-sec-title">交付物</div>
              <div className="ap-pills">
                {task.deliverables.map((file) => (
                  <span key={file} className="ap-pill">
                    {file}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Quick follow-up composer */}
          {task.column !== 'done' && (
            <div className="ap-drawer-sec">
              <div className="ap-drawer-sec-title">
                <MessageIcon size={12} />
                <span>向子会话补充指令</span>
              </div>
              <form onSubmit={(e) => void handleSendReply(e)} className="ap-quick-row">
                <input
                  className="ap-input"
                  style={{ flex: 1 }}
                  placeholder="补充细节、纠偏方向或确认方案…"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                />
                <button type="submit" className="ap-btn ap-btn-sm ap-btn-primary" disabled={busy || !replyText.trim()}>
                  <SendIcon size={12} />
                  <span>发送</span>
                </button>
              </form>
            </div>
          )}

          {/* Recent Session Tail */}
          {task.column !== 'triage' && (
            <div className="ap-drawer-sec">
              <div className="ap-drawer-sec-title">最近对话尾流</div>
              {loadingTail ? (
                <div style={{ fontSize: 12, opacity: 0.7 }}>正在加载最近对话…</div>
              ) : turns.length === 0 ? (
                <div style={{ fontSize: 12, opacity: 0.7 }}>暂无会话记录。</div>
              ) : (
                <div className="ap-tail-list">
                  {turns.map((turn, idx) => (
                    <div key={idx} className={`ap-tail-item ap-tail-${turn.role}`}>
                      <div className="ap-tail-role">{turn.role === 'user' ? '用户 / 指令' : '子会话'}</div>
                      <div className="ap-tail-text">{turn.text}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
