import { useEffect, useMemo, useRef } from 'react';
import { useAutopilotStore } from '../store.ts';
import type { DshGlobalSlotProps } from '../types.ts';
import { CompassIcon, KanbanIcon } from './Icons.tsx';
import {
  collectNativePendingSessions,
  countNeedsYouTotal,
  hideMasterSidebarRow,
  type SidebarElementLike,
} from './helpers.ts';

export function CompassSvg({ size = 16 }: { size?: number }) {
  return <CompassIcon size={size} />;
}

export function MasterPanelIcon({ size = 16 }: { size?: number }) {
  return (
    <span className="ap-icon-wrap" style={{ width: size, height: size }}>
      <CompassIcon size={size} />
    </span>
  );
}

export function AutopilotPanelIcon({
  size = 16,
  useSessions,
  useSessionStatus,
}: { size?: number } & DshGlobalSlotProps) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const sessionList = useSessions ? useSessions((s) => s) : undefined;
  const statusMap = useSessionStatus ? useSessionStatus((m) => m) : undefined;

  const tasks = snapshot?.tasks ?? [];
  const nativePending = useMemo(
    () => collectNativePendingSessions(statusMap, sessionList, tasks),
    [statusMap, sessionList, tasks],
  );
  const count = countNeedsYouTotal(tasks, nativePending);

  return (
    <span className="ap-icon-wrap" style={{ width: size, height: size }}>
      <KanbanIcon size={size} />
      {count > 0 && <span className="ap-badge">{count > 99 ? '99+' : count}</span>}
    </span>
  );
}

function MasterRowHider({ masterCwd }: { masterCwd?: string }) {
  const anchorRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    return hideMasterSidebarRow(anchorRef.current as unknown as SidebarElementLike | null, masterCwd);
  }, [masterCwd]);

  return <span ref={anchorRef} data-autopilot-master-row-anchor="" style={{ display: 'none' }} />;
}

export function SessionRowDot({ sessionId }: { sessionId: string }) {
  const masterSessionId = useAutopilotStore((s) => s.snapshot?.masterSessionId) || 'autopilot-master';
  const masterCwd = useAutopilotStore((s) => s.snapshot?.masterCwd);
  const task = useAutopilotStore((s) => s.tasksBySession.get(sessionId));

  // Keep Master and ephemeral triage/distill sessions out of the user's sidebar list.
  if (
    sessionId === masterSessionId ||
    sessionId.startsWith('autopilot-triage-') ||
    sessionId.startsWith('autopilot-distill-')
  ) {
    return <MasterRowHider masterCwd={masterCwd} />;
  }

  if (!task || task.column === 'done' || task.column === 'running') return null;

  const dotClass = task.lastError
    ? 'ap-dot-error'
    : task.column === 'needs_you'
      ? 'ap-dot-needs'
      : task.column === 'triage'
        ? 'ap-dot-triage'
        : 'ap-dot-later';
  const title = task.lastError
    ? `出错：${task.lastError}`
    : task.column === 'needs_you'
      ? '等待你的决策或查看'
      : task.column === 'triage'
        ? '分诊 / 待完善'
        : '已排期 / 挂起';

  return (
    <span
      className={`ap-dot ${dotClass}`}
      title={title}
      aria-label={title}
      onClick={(e) => e.stopPropagation()}
    />
  );
}
