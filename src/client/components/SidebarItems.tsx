import { useEffect, useMemo, useRef } from 'react';
import { useAutopilotStore } from '../store.ts';
import type { DshGlobalSlotProps } from '../types.ts';
import { CompassIcon, KanbanIcon } from './Icons.tsx';
import {
  countNeedsYouTotal,
  hideMasterSidebarRow,
  parseNativePendingKey,
  selectNativePendingKey,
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
  useSessionStatus,
}: { size?: number } & DshGlobalSlotProps) {
  const tasks = useAutopilotStore((s) => s.snapshot?.tasks);
  const pendingKey = useSessionStatus ? useSessionStatus(selectNativePendingKey) : '';

  const count = useMemo(() => {
    const list = tasks ?? [];
    const nativePending = parseNativePendingKey(pendingKey, list);
    return countNeedsYouTotal(list, nativePending);
  }, [pendingKey, tasks]);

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
  // Primitive selector returns a stable string so unchanged sidebar rows skip React re-renders.
  const rowKey = useAutopilotStore((s) => {
    const masterId = s.snapshot?.masterSessionId || 'autopilot-master';
    if (
      sessionId === masterId ||
      sessionId.startsWith('autopilot-triage-') ||
      sessionId.startsWith('autopilot-distill-')
    ) {
      return `hidden|${s.snapshot?.masterCwd || ''}`;
    }
    const task = s.tasksBySession.get(sessionId);
    if (!task || task.column === 'done' || task.column === 'running') return '';
    if (task.lastError) return `error|${task.lastError}`;
    return `${task.column}|`;
  });

  if (!rowKey) return null;
  if (rowKey.startsWith('hidden|')) {
    return <MasterRowHider masterCwd={rowKey.slice('hidden|'.length) || undefined} />;
  }

  const sepIdx = rowKey.indexOf('|');
  const kind = sepIdx >= 0 ? rowKey.slice(0, sepIdx) : rowKey;
  const detail = sepIdx >= 0 ? rowKey.slice(sepIdx + 1) : '';

  const dotClass =
    kind === 'error'
      ? 'ap-dot-error'
      : kind === 'needs_you'
        ? 'ap-dot-needs'
        : kind === 'triage'
          ? 'ap-dot-triage'
          : 'ap-dot-later';
  const title =
    kind === 'error'
      ? `出错：${detail}`
      : kind === 'needs_you'
        ? '等待你的决策或查看'
        : kind === 'triage'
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
