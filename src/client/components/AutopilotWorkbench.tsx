import { useEffect, useMemo } from 'react';
import { clientStore, useAutopilotStore } from '../store.ts';
import type { DshGlobalSlotProps } from '../types.ts';
import { AutomationView } from './AutomationView.tsx';
import { DshSplitButton } from './DshPrimitives.tsx';
import { ExternalLinkIcon, KanbanIcon, PlusIcon } from './Icons.tsx';
import { KanbanBoard } from './KanbanBoard.tsx';
import { MemoryHub } from './MemoryHub.tsx';
import { ScheduleDetailDrawer } from './ScheduleDetailDrawer.tsx';
import { TaskDrawer } from './TaskDrawer.tsx';
import {
  parseNativePendingKey,
  parseSessionMetaKey,
  selectNativePendingKey,
  selectSessionMetaKey,
} from './helpers.ts';

export interface AutopilotWorkbenchProps extends DshGlobalSlotProps {
  openSession: (sessionId: string) => void;
}

export function AutopilotWorkbench({
  useSessions,
  useSessionStatus,
  openSession,
}: AutopilotWorkbenchProps) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const loadedProposalsCount = useAutopilotStore((s) => s.memoryLibrary.proposals.length);
  const loadedActiveSchedulesCount = useAutopilotStore(
    (s) => s.schedules.items.filter((i) => i.status === 'active').length,
  );
  const loading = useAutopilotStore((s) => s.loading);
  const error = useAutopilotStore((s) => s.error);
  const activeTab = useAutopilotStore((s) => s.activeTab);
  const selectedTaskId = useAutopilotStore((s) => s.selectedTaskId);
  const selectedScheduleId = useAutopilotStore((s) => s.selectedScheduleId);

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

  const nativePending = useMemo(
    () => parseNativePendingKey(pendingKey, snapshot?.tasks ?? [], sessionList?.byId),
    [pendingKey, snapshot?.tasks, sessionList],
  );

  useEffect(() => {
    void clientStore.ensureCatalog();
  }, []);

  const pendingProposalsCount =
    loadedProposalsCount ||
    snapshot?.memory.pendingProposalsCount ||
    snapshot?.memory.candidates.length ||
    0;

  const activeAutomationsCount = useMemo(() => {
    if (loadedActiveSchedulesCount > 0) return loadedActiveSchedulesCount;
    const unbound = (snapshot?.nativeSchedules ?? []).filter((s) => s.status === 'active').length;
    const bound = (snapshot?.tasks ?? []).filter((t) => t.schedule?.scheduleId && !t.schedule.paused && t.column !== 'done').length;
    return unbound + bound;
  }, [loadedActiveSchedulesCount, snapshot?.nativeSchedules, snapshot?.tasks]);

  const masterId = snapshot?.masterSessionId || 'autopilot-master';
  const telemetry = snapshot?.telemetry;
  const kvBadgeText = telemetry
    ? telemetry.cacheHitRate !== undefined
      ? `KV ${Math.round(telemetry.cacheHitRate * 100)}%`
      : telemetry.promptEvals > 0
        ? `前缀变 ${telemetry.promptMutations}/${telemetry.promptEvals}`
        : null
    : null;
  const kvBadgeTitle = telemetry
    ? [
        `总管前缀求值 ${telemetry.promptEvals} 次（变更 ${telemetry.promptMutations} 次，静态变 ${telemetry.staticMutations} / 动态变 ${telemetry.dynamicMutations}，单轮峰值 ${telemetry.maxEvalsPerRun} 次）`,
        telemetry.usageSamples > 0
          ? `KV 命中 ${telemetry.totalCacheHitTokens} / 失配 ${telemetry.totalCacheMissTokens} tokens（样本 ${telemetry.usageSamples} 次）`
          : '暂未在总管会话事件中观测到缓存 token usage 字段（详情见 /api/autopilot/telemetry）',
        telemetry.triageRuns && telemetry.triageRuns > 0
          ? `巡检分诊 ${telemetry.triageRuns} 次（拦截 NO_ACTION ${telemetry.triageNoActionCount ?? 0} / 升级 ${telemetry.triageEscalatedCount ?? 0}）`
          : '',
      ]
        .filter(Boolean)
        .join('\n')
    : undefined;

  return (
    <div className="ap-page" data-autopilot-workbench="">
      <header className="ap-header">
        <div className="ap-brand">
          <KanbanIcon size={16} />
          <span className="ap-brand-title">看板（自动化任务）</span>
        </div>

        <nav className="ap-segmented" aria-label="Autopilot 视图切换">
          <button
            type="button"
            className={`ap-seg-btn${activeTab === 'kanban' ? ' active' : ''}`}
            onClick={() => clientStore.setActiveTab('kanban')}
          >
            任务看板
          </button>
          <button
            type="button"
            className={`ap-seg-btn${activeTab === 'automation' ? ' active' : ''}`}
            onClick={() => clientStore.setActiveTab('automation')}
          >
            自动化任务
            {activeAutomationsCount > 0 && (
              <span className="ap-count-pill">{activeAutomationsCount}</span>
            )}
          </button>
          <button
            type="button"
            className={`ap-seg-btn${activeTab === 'memory' ? ' active' : ''}`}
            onClick={() => clientStore.setActiveTab('memory')}
          >
            记忆中心
            {pendingProposalsCount > 0 && (
              <span className="ap-count-pill">{pendingProposalsCount}</span>
            )}
          </button>
        </nav>

        <span style={{ flex: 1 }} />

        <div className="ap-header-actions">
          {kvBadgeText && (
            <span
              className="ap-chip"
              title={kvBadgeTitle}
              data-kv-telemetry=""
              style={{ fontVariantNumeric: 'tabular-nums', cursor: 'default' }}
            >
              {kvBadgeText}
            </span>
          )}
          <button
            type="button"
            className="ap-btn ap-btn-ghost"
            onClick={() => openSession(masterId)}
            title="打开总管全屏对话会话"
          >
            <ExternalLinkIcon size={13} />
            <span>总管对话</span>
          </button>
          <DshSplitButton
            label="新建"
            icon={<PlusIcon size={13} />}
            onClick={() =>
              clientStore.setCreateModalOpen(true, activeTab === 'automation' ? 'once' : 'running')
            }
            menuItems={[
              {
                label: '手动创建看板任务',
                description: '立即派发子会话或放入分诊列',
                onClick: () => clientStore.setCreateModalOpen(true, 'running'),
              },
              {
                label: '手动创建自动化 / 定时任务',
                description: '设置一次性定时或周期调度规则',
                onClick: () => clientStore.setCreateModalOpen(true, 'once'),
              },
              {
                label: '在总管会话中创建',
                description: '直接口头告诉总管助理自动排期与拆单',
                onClick: () => openSession(masterId),
              },
            ]}
          />
        </div>
      </header>

      {loading && !snapshot && (
        <div className="ap-placeholder-box">正在加载总管助理状态…</div>
      )}

      {!loading && error && !snapshot && (
        <div className="ap-placeholder-box">
          <div className="ap-card-error-text">加载失败：{error}</div>
          <div>
            <button type="button" className="ap-btn" onClick={() => void clientStore.refreshAll()}>
              重试
            </button>
          </div>
        </div>
      )}

      {snapshot && activeTab === 'kanban' && (
        <KanbanBoard sessions={sessionList} nativePending={nativePending} openSession={openSession} />
      )}

      {snapshot && activeTab === 'automation' && (
        <AutomationView openSession={openSession} />
      )}

      {snapshot && activeTab === 'memory' && <MemoryHub />}

      {snapshot && selectedTaskId && (
        <TaskDrawer taskId={selectedTaskId} openSession={openSession} />
      )}

      {snapshot && selectedScheduleId && (
        <ScheduleDetailDrawer scheduleId={selectedScheduleId} openSession={openSession} />
      )}
    </div>
  );
}
