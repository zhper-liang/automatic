import { useMemo } from 'react';
import { clientStore, useAutopilotStore } from '../store.ts';
import type { DshGlobalSlotProps } from '../types.ts';
import { CompassIcon, ExternalLinkIcon, PlusIcon } from './Icons.tsx';
import { NativePendingCard, NativeScheduleCard, TaskCard } from './TaskCard.tsx';
import {
  countNeedsYouTotal,
  parseNativePendingKey,
  parseSessionMetaKey,
  projectNativeSchedules,
  selectNativePendingKey,
  selectSessionMetaKey,
} from './helpers.ts';

export interface RightDockKanbanProps extends DshGlobalSlotProps {
  openSession: (sessionId: string) => void;
  openWorkbench: () => void;
}

export function RightDockKanban({
  useSessions,
  useSessionStatus,
  openSession,
  openWorkbench,
}: RightDockKanbanProps) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const pendingKey = useSessionStatus ? useSessionStatus(selectNativePendingKey) : '';

  const relevantSessionIds = useMemo(() => {
    const ids = new Set<string>();
    if (pendingKey) {
      for (const row of pendingKey.split('\x1e')) {
        const sid = row.split('\x1f')[0];
        if (sid) ids.add(sid);
      }
    }
    for (const sched of snapshot?.nativeSchedules ?? []) {
      if (sched.target.kind === 'session') ids.add(sched.target.sessionId);
      else if (sched.lastDelivery?.targetSessionId) ids.add(sched.lastDelivery.targetSessionId);
    }
    return [...ids].sort();
  }, [pendingKey, snapshot?.nativeSchedules]);

  const sessionMetaKey = useSessions
    ? useSessions((s) => selectSessionMetaKey(s, relevantSessionIds))
    : '';
  const sessionList = useMemo(() => parseSessionMetaKey(sessionMetaKey), [sessionMetaKey]);

  const tasks = snapshot?.tasks ?? [];
  const needsTasks = useMemo(() => tasks.filter((t) => t.column === 'needs_you'), [tasks]);
  const runningTasks = useMemo(() => tasks.filter((t) => t.column === 'running'), [tasks]);
  const triageCount = useMemo(() => tasks.filter((t) => t.column === 'triage').length, [tasks]);
  const schedules = useMemo(() => (snapshot ? projectNativeSchedules(snapshot, sessionList) : []), [snapshot, sessionList]);
  const runningSchedules = useMemo(() => schedules.filter(({ item }) => item.executionActive), [schedules]);
  const runningCount = runningTasks.length + runningSchedules.length;
  const laterCount = tasks.filter((t) => t.column === 'later').length + schedules.length - runningSchedules.length;
  const nativePending = useMemo(
    () => parseNativePendingKey(pendingKey, tasks, sessionList?.byId),
    [pendingKey, tasks, sessionList],
  );
  const needsTotal = needsTasks.length + nativePending.length;

  return (
    <div className="ap-dock" data-autopilot-right-dock="">
      <div className="ap-dock-head">
        <div className="ap-brand" style={{ fontSize: 13 }}>
          <CompassIcon size={14} />
          <span>总管看板</span>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className="ap-btn ap-btn-sm ap-btn-ghost"
            onClick={() => clientStore.setCreateModalOpen(true)}
          >
            <PlusIcon size={12} />
            <span>任务</span>
          </button>
          <button
            type="button"
            className="ap-btn ap-btn-sm ap-btn-ghost"
            onClick={openWorkbench}
          >
            <ExternalLinkIcon size={12} />
            <span>全景</span>
          </button>
        </div>
      </div>

      {(triageCount > 0 || laterCount > 0) && (
        <div className="ap-pills">
          {triageCount > 0 && (
            <button type="button" className="ap-pill ap-pill-btn" onClick={openWorkbench}>
              分诊 {triageCount}
            </button>
          )}
          {laterCount > 0 && (
            <button
              type="button"
              className="ap-pill ap-pill-btn"
              onClick={() => {
                clientStore.setActiveTab('automation');
                openWorkbench();
              }}
            >
              已排期 {laterCount}
            </button>
          )}
        </div>
      )}

      <div className="ap-dock-sec-title">
        <span className="ap-dot ap-dot-needs" />
        <span>需要你处理 / 受阻 ({needsTotal})</span>
      </div>
      {needsTasks.map((t) => (
        <TaskCard key={t.id} task={t} compact openSession={openSession} />
      ))}
      {nativePending.map((n) => (
        <NativePendingCard key={n.sessionId} item={n} openSession={openSession} />
      ))}
      {needsTotal === 0 && (
        <div className="ap-empty-hint">当前没有待拍板或受阻事项。</div>
      )}

      <div className="ap-dock-sec-title" style={{ marginTop: 4 }}>
        <span className="ap-dot ap-dot-running" />
        <span>运行中 ({runningCount})</span>
      </div>
      {runningTasks.map((t) => (
        <TaskCard key={t.id} task={t} compact openSession={openSession} />
      ))}
      {runningSchedules.map((schedule) => (
        <NativeScheduleCard key={schedule.item.id} schedule={schedule} openSession={openSession} />
      ))}
      {runningCount === 0 && (
        <div className="ap-empty-hint">暂无运行中的子任务。</div>
      )}
    </div>
  );
}

export function RightDockTabTitle() {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
      <CompassIcon size={14} />
      <span>总管看板</span>
    </span>
  );
}

export function AutopilotHeaderAction({
  useSessionStatus,
  onOpenDock,
}: DshGlobalSlotProps & { onOpenDock: () => void }) {
  const tasks = useAutopilotStore((s) => s.snapshot?.tasks);
  const pendingKey = useSessionStatus ? useSessionStatus(selectNativePendingKey) : '';

  const count = useMemo(() => {
    const list = tasks ?? [];
    const nativePending = parseNativePendingKey(pendingKey, list);
    return countNeedsYouTotal(list, nativePending);
  }, [pendingKey, tasks]);

  return (
    <button
      type="button"
      className="ap-btn ap-btn-sm ap-btn-ghost"
      title="在右侧栏打开总管看板"
      onClick={onOpenDock}
    >
      <CompassIcon size={13} />
      <span>看板</span>
      {count > 0 && <span className="ap-dot ap-dot-needs" style={{ marginLeft: 1 }} />}
    </button>
  );
}
