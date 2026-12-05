import { useState } from 'react';
import { clientStore } from '../store.ts';
import type { NativePendingItem, SnoozeAction, TaskView } from '../types.ts';
import { DshSwitch } from './DshPrimitives.tsx';
import {
  AlertIcon,
  CheckIcon,
  ClockIcon,
  ExternalLinkIcon,
  FolderIcon,
  PlayIcon,
  RefreshIcon,
  RepeatIcon,
  SparklesIcon,
} from './Icons.tsx';
import {
  computeSnoozeIso,
  formatCompactTime,
  formatRelativeScheduleTime,
  formatScheduleRule,
  type NativeScheduleView,
  formatModelLabel,
  formatTaskStatusLabel,
  nativePendingLabel,
  shortPath,
} from './helpers.ts';

export function TaskCard({
  task,
  compact = false,
  openSession,
}: {
  task: TaskView;
  compact?: boolean;
  openSession: (sessionId: string) => void;
}) {
  const [snoozeOpen, setSnoozeOpen] = useState(false);
  const [snoozeAction, setSnoozeAction] = useState<SnoozeAction>('notify');
  const [busy, setBusy] = useState(false);

  const isRecurring = task.schedule?.mode === 'recurring' && !task.schedule.paused;

  const runAction = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  return (
    <article
      className={`ap-card${task.lastError ? ' ap-card-error' : ''}${task.column === 'needs_you' ? ' ap-card-needs' : ''}`}
      data-task-id={task.id}
      onClick={() => clientStore.openTaskDrawer(task.id)}
    >
      <div className="ap-card-top">
        <span className="ap-card-title">{task.title}</span>
        <span className={`ap-status-chip ap-status-${task.column}`}>
          {formatTaskStatusLabel(task)}
        </span>
      </div>

      {task.summary && <div className="ap-card-summary">{task.summary}</div>}
      {task.ask && <div className="ap-card-ask">{task.ask}</div>}
      {task.lastError && (
        <div className="ap-card-error-text">
          <AlertIcon size={12} />
          <span>{task.lastError}</span>
        </div>
      )}

      {/* Compact scannable meta pills (full details live in Side Drawer) */}
      {!compact && (
        <div className="ap-pills">
          <span className="ap-pill" title={task.cwd}>
            <FolderIcon size={11} />
            <span>{shortPath(task.cwd)}</span>
          </span>
          {task.schedule?.mode === 'recurring' && (
            <span className="ap-pill ap-pill-accent" title={task.schedule.nextRunAt ? `下次：${formatCompactTime(task.schedule.nextRunAt)}` : undefined}>
              <RepeatIcon size={11} />
              <span>{task.schedule.summary || '周期执行'}</span>
            </span>
          )}
          {task.snoozedUntil && task.column === 'later' && (
            <span className="ap-pill">
              <ClockIcon size={11} />
              <span>{formatCompactTime(task.snoozedUntil)}</span>
            </span>
          )}
          {task.priority ? <span className="ap-pill">P{task.priority}</span> : null}
          {task.model && <span className="ap-pill">{formatModelLabel(task.model)}</span>}
        </div>
      )}

      {/* Decision option pills from Worker autopilot_report */}
      {task.options && task.options.length > 0 && (
        <div className="ap-pills" style={{ paddingTop: 2 }} onClick={(e) => e.stopPropagation()}>
          {task.options.map((opt) => (
            <button
              key={opt}
              type="button"
              className="ap-btn ap-btn-sm ap-btn-primary"
              disabled={busy}
              onClick={() => void runAction(() => clientStore.pickTaskOption(task.id, opt))}
            >
              {opt}
            </button>
          ))}
        </div>
      )}

      {/* Minimal column-tailored action row */}
      <div className="ap-card-actions" onClick={(e) => e.stopPropagation()}>
        {task.column === 'triage' && (
          <>
            <button
              type="button"
              className="ap-btn ap-btn-sm ap-btn-primary"
              disabled={busy}
              onClick={() => void runAction(() => clientStore.wakeTaskNow(task.id))}
            >
              <PlayIcon size={11} />
              <span>开始执行</span>
            </button>
            <button
              type="button"
              className="ap-btn ap-btn-sm ap-btn-ghost"
              disabled={busy}
              title="请总管协助细化需求与验收标准"
              onClick={() => void runAction(() => clientStore.triageAssistTask(task, 'specify'))}
            >
              <SparklesIcon size={11} />
              <span>总管细化</span>
            </button>
          </>
        )}

        {task.column === 'later' && (
          <button
            type="button"
            className="ap-btn ap-btn-sm ap-btn-primary"
            disabled={busy}
            onClick={() => void runAction(() => clientStore.wakeTaskNow(task.id))}
          >
            <PlayIcon size={11} />
            <span>立即推进</span>
          </button>
        )}

        {task.column !== 'triage' && (
          <button
            type="button"
            className="ap-btn ap-btn-sm ap-btn-ghost"
            onClick={() => openSession(task.sessionId)}
          >
            <ExternalLinkIcon size={11} />
            <span>会话</span>
          </button>
        )}

        {task.column === 'needs_you' && (
          <>
            <button
              type="button"
              className="ap-btn ap-btn-sm ap-btn-ghost"
              disabled={busy}
              onClick={() => void runAction(() => clientStore.completeTaskWithUndo(task))}
            >
              <CheckIcon size={11} />
              <span>{isRecurring ? '本次已阅' : '完成'}</span>
            </button>
            <button
              type="button"
              className="ap-btn ap-btn-sm ap-btn-ghost"
              disabled={busy}
              onClick={() => setSnoozeOpen((v) => !v)}
            >
              <ClockIcon size={11} />
              <span>推迟</span>
            </button>
          </>
        )}

        {task.lastError && (
          <button
            type="button"
            className="ap-btn ap-btn-sm ap-btn-danger"
            disabled={busy}
            onClick={() => void runAction(() => clientStore.retryTask(task.id))}
          >
            <RefreshIcon size={11} />
            <span>重试</span>
          </button>
        )}

        {task.column === 'done' && (
          <button
            type="button"
            className="ap-btn ap-btn-sm ap-btn-ghost"
            disabled={busy}
            onClick={() =>
              void runAction(async () => {
                await clientStore.updateTask(task.id, { status: 'waiting_user', attention: true });
              })
            }
          >
            重开
          </button>
        )}
      </div>

      {/* Inline quick snooze popover with notify vs wake_worker choice */}
      {snoozeOpen && (
        <div className="ap-snooze-box" onClick={(e) => e.stopPropagation()}>
          <div className="ap-pills">
            {(
              [
                ['2h', '2 小时后'],
                ['tomorrow9', '明早 09:00'],
                ['nextMon9', '下周一'],
              ] as const
            ).map(([preset, lbl]) => (
              <button
                key={preset}
                type="button"
                className="ap-btn ap-btn-sm"
                disabled={busy}
                onClick={() =>
                  void runAction(async () => {
                    await clientStore.snoozeTaskWithUndo(task, computeSnoozeIso(preset), lbl, snoozeAction);
                    setSnoozeOpen(false);
                  })
                }
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="ap-check-label" style={{ fontSize: 11, justifyContent: 'space-between' }}>
            <span>到点自动拉起子会话执行</span>
            <DshSwitch
              checked={snoozeAction === 'wake_worker'}
              onChange={(checked) => setSnoozeAction(checked ? 'wake_worker' : 'notify')}
              ariaLabel="到点自动拉起子会话执行"
            />
          </div>
        </div>
      )}
    </article>
  );
}

export function NativePendingCard({
  item,
  openSession,
}: {
  item: NativePendingItem;
  openSession: (sessionId: string) => void;
}) {
  return (
    <article className="ap-card ap-card-native" data-native-session={item.sessionId}>
      <div className="ap-card-top">
        <span className="ap-card-title">{item.title}</span>
        <span className="ap-status-chip ap-status-needs_you">原生会话</span>
      </div>
      <div className="ap-card-summary">{nativePendingLabel(item.kind)}</div>
      {item.cwd && (
        <div className="ap-pills">
          <span className="ap-pill" title={item.cwd}>
            <FolderIcon size={11} />
            <span>{shortPath(item.cwd)}</span>
          </span>
        </div>
      )}
      <div className="ap-card-actions">
        <button
          type="button"
          className="ap-btn ap-btn-sm ap-btn-primary"
          onClick={() => openSession(item.sessionId)}
        >
          <ExternalLinkIcon size={11} />
          <span>前往批准 / 回复</span>
        </button>
      </div>
    </article>
  );
}

export function NativeScheduleCard({ schedule, openSession }: {
  schedule: NativeScheduleView;
  openSession: (id: string) => void;
}) {
  const { item, cwd, sessionId } = schedule;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const paused = item.status === 'paused';
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <article
      className="ap-card ap-card-native"
      data-native-schedule={item.id}
      onClick={() => clientStore.openScheduleDrawer(item.id)}
    >
      <div className="ap-card-top">
        <span className="ap-card-title">{item.title}</span>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          <span className="ap-status-chip ap-status-source">原生定时</span>
          <span className={`ap-status-chip${item.executionActive ? ' ap-status-running' : ''}`}>
            {item.executionActive ? '运行中' : paused ? '已暂停' : '已排期'}
          </span>
        </div>
      </div>
      <div className="ap-card-summary">
        {formatScheduleRule(item)}
        {item.prompt && item.prompt !== item.title ? ` · ${item.prompt}` : ''}
      </div>
      <div className="ap-pills">
        {!paused && (
          <span className="ap-pill" title={item.scheduledAt}>
            <ClockIcon size={11} />
            <span>{formatRelativeScheduleTime(item.scheduledAt)}</span>
          </span>
        )}
        {cwd && (
          <span className="ap-pill" title={cwd}>
            <FolderIcon size={11} />
            <span>{shortPath(cwd)}</span>
          </span>
        )}
      </div>
      {error && <div className="ap-card-error-text" role="alert">{error}</div>}
      <div className="ap-card-actions" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="ap-btn ap-btn-sm ap-btn-primary"
          disabled={busy}
          onClick={() => void run(async () => { await clientStore.adoptSchedule(item.id); })}
        >
          纳入看板
        </button>
        <button
          type="button"
          className="ap-btn ap-btn-sm ap-btn-ghost"
          disabled={busy || item.executionActive}
          onClick={() => void run(() => clientStore.runScheduleNow(item.id))}
        >
          立即运行
        </button>
        <button
          type="button"
          className="ap-btn ap-btn-sm ap-btn-ghost"
          disabled={busy}
          onClick={() => void run(() => clientStore.toggleScheduleActive(item.id, paused, item.updatedAt))}
        >
          {paused ? '恢复' : '暂停'}
        </button>
        {sessionId && (
          <button
            type="button"
            className="ap-btn ap-btn-sm ap-btn-ghost"
            onClick={() => openSession(sessionId)}
          >
            会话
          </button>
        )}
        <button
          type="button"
          className="ap-btn ap-btn-sm ap-btn-danger"
          disabled={busy}
          onClick={() => {
            if (window.confirm(`删除日程「${item.title}」？`)) {
              void run(() => clientStore.deleteSchedule(item.id, item.updatedAt));
            }
          }}
        >
          删除
        </button>
      </div>
    </article>
  );
}
