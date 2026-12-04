import { useEffect, useMemo, useState } from 'react';
import { formatRelativeScheduleTime } from '../../schedule.ts';
import * as api from '../api.ts';
import { clientStore, useAutopilotStore } from '../store.ts';
import type { TranscriptTurn } from '../types.ts';
import { DshFormCard, DshFormRow, DshSelect, type DshSelectGroup, type DshSelectOption } from './DshPrimitives.tsx';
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
import { SkillPicker } from './SkillPicker.tsx';
import {
  decodeModelKey,
  encodeModelKey,
  formatCompactTime,
  formatScheduleRule,
  formatTaskStatusLabel,
  shortPath,
} from './helpers.ts';

const PRIORITY_OPTIONS: DshSelectOption[] = [
  { value: '0', label: '普通' },
  { value: '1', label: '较高 (P1)' },
  { value: '2', label: '紧急 (P2)' },
];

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
  const [skills, setSkills] = useState<string[]>([]);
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
    setSkills((task.skills ?? []).filter((s) => s !== 'autopilot-memory'));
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

  const workspaceOptions = useMemo<DshSelectOption[]>(() => {
    const map = new Map<string, string>();
    const add = (path?: string, label?: string) => {
      if (!path?.trim() || map.has(path)) return;
      map.set(path, label && label !== path ? `${label} (${shortPath(path)})` : shortPath(path));
    };
    if (task?.cwd) add(task.cwd);
    for (const w of snapshot?.workspaces ?? []) add(w.path, w.title);
    for (const w of catalog?.workspaces ?? []) add(w.path, w.title);
    return [...map.entries()].map(([value, label]) => ({ value, label, description: value }));
  }, [task?.cwd, snapshot?.workspaces, catalog?.workspaces]);

  const modelGroups = useMemo<DshSelectGroup[]>(() => {
    const groups: DshSelectGroup[] = [{ label: '', options: [{ value: '', label: '跟随默认' }] }];
    for (const g of catalog?.models?.groups ?? []) {
      groups.push({
        label: g.name || g.id,
        options: g.models.map((m) => ({
          value: `${g.id}/${m.id}`,
          label: m.name || m.id,
          description: `${g.id}/${m.id}`,
        })),
      });
    }
    return groups;
  }, [catalog]);

  if (!task) return null;

  const boundNativeSchedule = task.schedule?.scheduleId
    ? schedules.items.find((s) => s.id === task.schedule?.scheduleId)
    : undefined;

  const isRecurring = task.schedule?.mode === 'recurring' && !task.schedule.paused;
  const memorySkillActive = snapshot?.settings.memorySkillEnabled !== false;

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
    await run(() => clientStore.deleteTask(task.id));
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
        <header className="ap-drawer-head">
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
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

          {/* Bound Schedule / Snooze Control */}
          {(task.schedule || task.snoozedUntil) && (
            <div className="ap-drawer-sec">
              <div className="ap-drawer-sec-title">
                {task.schedule?.mode === 'recurring' ? <RepeatIcon size={12} /> : <ClockIcon size={12} />}
                <span>时间绑定与自动化</span>
              </div>
              <div className="ap-subpanel">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12.5, flexWrap: 'wrap' }}>
                  <strong>
                    {boundNativeSchedule
                      ? formatScheduleRule(boundNativeSchedule)
                      : task.schedule?.summary || '一次性定时唤醒'}
                  </strong>
                  <span style={{ color: 'var(--dsw-alias-label-tertiary, gray)' }}>
                    {boundNativeSchedule
                      ? boundNativeSchedule.status === 'paused'
                        ? '已暂停'
                        : `下次：${formatRelativeScheduleTime(boundNativeSchedule.scheduledAt)}`
                      : task.snoozedUntil
                        ? `到期：${formatCompactTime(task.snoozedUntil)}`
                        : task.schedule?.nextRunAt
                          ? `下次：${formatRelativeScheduleTime(task.schedule.nextRunAt)}`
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
                        }, boundNativeSchedule.status === 'paused' ? '已恢复周期调度' : '已暂停周期调度')
                      }
                    >
                      {boundNativeSchedule.status === 'paused' ? '恢复调度' : '暂停调度'}
                    </button>
                    <button
                      type="button"
                      className="ap-btn ap-btn-sm ap-btn-ghost"
                      onClick={() => clientStore.openScheduleDrawer(boundNativeSchedule.id)}
                    >
                      编辑规则 / 运行记录
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Editable Description & Properties (DSH native cards + DshSelect + SkillPicker) */}
          <div className="ap-drawer-sec">
            <div className="ap-drawer-sec-title">描述与属性</div>
            <textarea
              className="ap-textarea"
              rows={4}
              placeholder="补充 Markdown 任务描述、上下文线索或验收要求…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />

            <DshFormCard>
              <DshFormRow label="工作区">
                <DshSelect
                  variant="row"
                  align="end"
                  searchable
                  ariaLabel="工作区"
                  value={cwd}
                  options={workspaceOptions}
                  onChange={setCwd}
                />
              </DshFormRow>
              <DshFormRow label="优先级">
                <DshSelect
                  variant="row"
                  align="end"
                  ariaLabel="优先级"
                  value={String(priority)}
                  options={PRIORITY_OPTIONS}
                  onChange={(val) => setPriority(Number(val))}
                />
              </DshFormRow>
              <DshFormRow label="模型">
                <DshSelect
                  variant="row"
                  align="end"
                  searchable
                  ariaLabel="模型"
                  value={modelKey}
                  groups={modelGroups}
                  onChange={setModelKey}
                />
              </DshFormRow>
            </DshFormCard>

            <div className="ap-field">
              <label className="ap-label">任务技能</label>
              <SkillPicker
                selected={skills}
                available={catalog?.skills ?? []}
                memorySkillActive={memorySkillActive}
                onChange={setSkills}
              />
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

          {task.deliverables && task.deliverables.length > 0 && (
            <div className="ap-drawer-sec">
              <div className="ap-drawer-sec-title">交付物</div>
              <div className="ap-pills">
                {task.deliverables.map((file) => (
                  <span key={file} className="ap-pill">{file}</span>
                ))}
              </div>
            </div>
          )}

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

          {task.column !== 'triage' && (
            <div className="ap-drawer-sec">
              <div className="ap-drawer-sec-title">最近对话尾流</div>
              {loadingTail ? (
                <div className="ap-empty-hint">正在加载最近对话…</div>
              ) : turns.length === 0 ? (
                <div className="ap-empty-hint">暂无会话记录。</div>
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
