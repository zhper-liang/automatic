import { useEffect, useMemo } from 'react';
import { clientStore, useAutopilotStore } from '../store.ts';
import type { DshGlobalSlotProps } from '../types.ts';
import { ExternalLinkIcon, KanbanIcon, PlusIcon } from './Icons.tsx';
import { KanbanBoard } from './KanbanBoard.tsx';
import { MemoryHub } from './MemoryHub.tsx';
import { TaskDrawer } from './TaskDrawer.tsx';
import { collectNativePendingSessions } from './helpers.ts';

export interface AutopilotWorkbenchProps extends DshGlobalSlotProps {
  openSession: (sessionId: string) => void;
}

export function AutopilotWorkbench({
  useSessions,
  useSessionStatus,
  openSession,
}: AutopilotWorkbenchProps) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const memoryLibrary = useAutopilotStore((s) => s.memoryLibrary);
  const loading = useAutopilotStore((s) => s.loading);
  const error = useAutopilotStore((s) => s.error);
  const activeTab = useAutopilotStore((s) => s.activeTab);
  const selectedTaskId = useAutopilotStore((s) => s.selectedTaskId);

  const sessionList = useSessions ? useSessions((s) => s) : undefined;
  const statusMap = useSessionStatus ? useSessionStatus((m) => m) : undefined;

  const nativePending = useMemo(
    () => collectNativePendingSessions(statusMap, sessionList, snapshot?.tasks ?? []),
    [statusMap, sessionList, snapshot?.tasks],
  );

  useEffect(() => {
    void clientStore.ensureCatalog();
  }, []);

  const pendingProposalsCount =
    memoryLibrary.proposals.length ||
    snapshot?.memory.pendingProposalsCount ||
    snapshot?.memory.candidates.length ||
    0;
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
          <span className="ap-brand-title">看板</span>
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
          <button
            type="button"
            className="ap-btn ap-btn-primary"
            onClick={() => clientStore.setCreateModalOpen(true)}
          >
            <PlusIcon size={13} />
            <span>新建任务</span>
          </button>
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
        <KanbanBoard nativePending={nativePending} openSession={openSession} />
      )}

      {snapshot && activeTab === 'memory' && <MemoryHub />}

      {snapshot && selectedTaskId && (
        <TaskDrawer taskId={selectedTaskId} openSession={openSession} />
      )}
    </div>
  );
}
