import { useMemo, useState } from 'react';
import { clientStore, useAutopilotStore } from '../store.ts';
import type { NativePendingItem } from '../types.ts';
import {
  FolderIcon,
  RefreshIcon,
  SearchIcon,
  SendIcon,
  SlidersIcon,
  XIcon,
} from './Icons.tsx';
import { NativePendingCard, TaskCard } from './TaskCard.tsx';
import { decodeModelKey, encodeModelKey, filterTasksForBoard, shortPath } from './helpers.ts';

export function KanbanBoard({
  nativePending,
  openSession,
}: {
  nativePending: readonly NativePendingItem[];
  openSession: (sessionId: string) => void;
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const catalog = useAutopilotStore((s) => s.catalog);
  const selectedWorkspace = useAutopilotStore((s) => s.selectedWorkspace);
  const searchQuery = useAutopilotStore((s) => s.searchQuery);
  const nudging = useAutopilotStore((s) => s.nudging);

  const [captureText, setCaptureText] = useState('');
  const [sending, setSending] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [nudgeFeedback, setNudgeFeedback] = useState<string | null>(null);

  const allTasks = snapshot?.tasks ?? [];
  const settings = snapshot?.settings;
  const autoSelectWorkspace = settings?.autoSelectWorkspace !== false;

  const workspaceOptions = useMemo(() => {
    const map = new Map<string, { path: string; label: string; count: number }>();
    const add = (path?: string, title?: string) => {
      if (!path?.trim()) return;
      if (!map.has(path)) {
        map.set(path, {
          path,
          label: title && title !== path ? `${title} (${shortPath(path)})` : shortPath(path),
          count: 0,
        });
      }
    };
    for (const w of snapshot?.workspaces ?? []) add(w.path, w.title);
    for (const w of catalog?.workspaces ?? []) add(w.path, w.title);
    if (settings?.defaultCwd) add(settings.defaultCwd);
    for (const t of allTasks) add(t.cwd);
    for (const t of allTasks) {
      if (t.column !== 'done') {
        const entry = map.get(t.cwd);
        if (entry) entry.count += 1;
      }
    }
    return [...map.values()];
  }, [snapshot, catalog, settings, allTasks]);

  const filteredTasks = useMemo(
    () => filterTasksForBoard(allTasks, selectedWorkspace, searchQuery),
    [allTasks, selectedWorkspace, searchQuery],
  );

  const filteredNative = useMemo(() => {
    const ws = selectedWorkspace !== 'all' ? selectedWorkspace : '';
    const q = searchQuery.trim().toLowerCase();
    return nativePending.filter((item) => {
      if (ws && item.cwd && item.cwd !== ws) return false;
      if (!q) return true;
      return item.title.toLowerCase().includes(q) || (item.cwd?.toLowerCase().includes(q) ?? false);
    });
  }, [nativePending, selectedWorkspace, searchQuery]);

  // 5-column order with auto-collapse on empty columns:
  // 1. 分诊 / 待完善 -> 2. 已排期 / 挂起 -> 3. 运行中 -> 4. 需要你处理 / 受阻 -> 5. 完成
  const columns = useMemo(
    () => [
      {
        key: 'triage',
        title: '分诊 / 待完善',
        dotClass: 'ap-dot-triage',
        items: filteredTasks.filter((t) => t.column === 'triage'),
        native: [] as NativePendingItem[],
      },
      {
        key: 'later',
        title: '已排期 / 挂起',
        dotClass: 'ap-dot-later',
        items: filteredTasks.filter((t) => t.column === 'later'),
        native: [] as NativePendingItem[],
      },
      {
        key: 'running',
        title: '运行中',
        dotClass: 'ap-dot-running',
        items: filteredTasks.filter((t) => t.column === 'running'),
        native: [] as NativePendingItem[],
      },
      {
        key: 'needs_you',
        title: '需要你处理 / 受阻',
        dotClass: 'ap-dot-needs',
        items: filteredTasks.filter((t) => t.column === 'needs_you'),
        native: filteredNative,
      },
      {
        key: 'done',
        title: '完成',
        dotClass: 'ap-dot-done',
        items: filteredTasks.filter((t) => t.column === 'done'),
        native: [] as NativePendingItem[],
      },
    ],
    [filteredTasks, filteredNative],
  );

  const handleSendToMaster = async () => {
    const text = captureText.trim();
    if (!text || sending) return;
    setSending(true);
    setCaptureError(null);
    try {
      await clientStore.sendMasterMessage(text);
      setCaptureText('');
    } catch (err) {
      setCaptureError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  };

  const handleNudge = async () => {
    if (nudging) return;
    setNudgeFeedback(null);
    try {
      const res = await clientStore.nudgeNow();
      const woke = res.wokenSnoozedIds.length + res.wokenWorkerIds.length + res.nudgedTaskIds.length;
      setNudgeFeedback(
        woke > 0
          ? `巡检完成：唤醒 ${woke} 项`
          : res.skipped === 'quiet-hours'
            ? '当前处于免打扰时段'
            : '当前无到期事项',
      );
      window.setTimeout(() => setNudgeFeedback(null), 3500);
    } catch (err) {
      setNudgeFeedback(`巡检失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const toggleDefaultSkill = (skillName: string) => {
    const cur = settings?.enabledSkills ?? [];
    const next = cur.includes(skillName) ? cur.filter((s) => s !== skillName) : [...cur, skillName];
    void clientStore.patchSettings({ enabledSkills: next });
  };

  return (
    <div className="ap-board-shell">
      {/* Option A Hero: Promoted Chief Assistant quick-dispatch composer */}
      <div className="ap-hero-wrap">
        <div className="ap-hero-composer">
          <input
            className="ap-hero-input"
            placeholder="对总管助理说一句话：丢个想法、拆多件待办、或口头指定模型/工作区（Enter 发送）…"
            value={captureText}
            onChange={(e) => setCaptureText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSendToMaster();
              }
            }}
          />
          <span className="ap-hero-hint" title="工作区路由模式">
            {autoSelectWorkspace ? '自动选区' : shortPath(settings?.defaultCwd || '~')}
          </span>
          <button
            type="button"
            className="ap-btn ap-btn-primary"
            disabled={sending || !captureText.trim()}
            onClick={() => void handleSendToMaster()}
          >
            <SendIcon size={13} />
            <span>{sending ? '发送中…' : '发给总管'}</span>
          </button>
        </div>

        {captureError && <div className="ap-card-error-text">{captureError}</div>}

        {/* Hermes-style Board Control Strip: BoardSwitcher + Search + Nudge + Collapsible Defaults */}
        <div className="ap-control-bar">
          <div className="ap-control-group">
            <label className="ap-select-wrap" title="按工作区切换看板视图 (BoardSwitcher)">
              <FolderIcon size={13} />
              <select
                className="ap-select ap-select-subtle"
                value={selectedWorkspace}
                onChange={(e) => clientStore.setSelectedWorkspace(e.target.value)}
              >
                <option value="all">全部工作区 ({allTasks.filter((t) => t.column !== 'done').length})</option>
                {workspaceOptions.map((ws) => (
                  <option key={ws.path} value={ws.path}>
                    {ws.label} ({ws.count})
                  </option>
                ))}
              </select>
            </label>

            <div className="ap-search-wrap">
              <SearchIcon size={13} />
              <input
                className="ap-search-input"
                placeholder="筛选标题、摘要或路径…"
                value={searchQuery}
                onChange={(e) => clientStore.setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="ap-icon-btn"
                  aria-label="清空搜索"
                  onClick={() => clientStore.setSearchQuery('')}
                >
                  <XIcon size={12} />
                </button>
              )}
            </div>
          </div>

          <div className="ap-control-group">
            {nudgeFeedback && <span className="ap-inline-hint">{nudgeFeedback}</span>}
            <button
              type="button"
              className="ap-btn ap-btn-ghost ap-btn-sm"
              disabled={nudging}
              title="立即运行一次守门员心跳检查（唤醒到期推迟与跟进）"
              onClick={() => void handleNudge()}
            >
              <RefreshIcon size={13} />
              <span>{nudging ? '巡检中…' : '立即巡检'}</span>
            </button>
            <button
              type="button"
              className={`ap-btn ap-btn-ghost ap-btn-sm${configOpen ? ' active' : ''}`}
              onClick={() => setConfigOpen((v) => !v)}
            >
              <SlidersIcon size={13} />
              <span>默认配置</span>
            </button>
          </div>
        </div>

        {/* Collapsible defaults drawer strip (keeps board clean when closed) */}
        {configOpen && (
          <div className="ap-defaults-panel">
            <label className="ap-check-label">
              <input
                type="checkbox"
                checked={autoSelectWorkspace}
                onChange={(e) => void clientStore.patchSettings({ autoSelectWorkspace: e.target.checked })}
              />
              <span>默认工作区由总管自动选择</span>
            </label>

            {!autoSelectWorkspace && (
              <label className="ap-inline-field">
                <span>固定默认工作区</span>
                <select
                  className="ap-select"
                  value={settings?.defaultCwd || snapshot?.defaultCwd || '~'}
                  onChange={(e) => void clientStore.patchSettings({ defaultCwd: e.target.value })}
                >
                  {workspaceOptions.map((w) => (
                    <option key={w.path} value={w.path}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="ap-inline-field">
              <span>总管模型</span>
              <select
                className="ap-select"
                value={encodeModelKey(settings?.masterModel)}
                onChange={(e) => {
                  const spec = decodeModelKey(e.target.value) ?? null;
                  void clientStore.patchSettings({ masterModel: spec });
                }}
              >
                <option value="">跟随 DSH 全局</option>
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
            </label>

            <label className="ap-inline-field">
              <span>子任务默认模型</span>
              <select
                className="ap-select"
                value={encodeModelKey(settings?.workerDefaultModel)}
                onChange={(e) => {
                  const spec = decodeModelKey(e.target.value) ?? null;
                  void clientStore.patchSettings({ workerDefaultModel: spec });
                }}
              >
                <option value="">跟随 DSH 全局</option>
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
            </label>

            <label className="ap-inline-field">
              <span>巡检分诊模型</span>
              <select
                className="ap-select"
                value={encodeModelKey(settings?.triageModel)}
                onChange={(e) => {
                  const spec = decodeModelKey(e.target.value) ?? null;
                  void clientStore.patchSettings({ triageModel: spec });
                }}
              >
                <option value="">跟随子任务默认模型</option>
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
            </label>

            <label className="ap-inline-field">
              <span>记忆生成模型</span>
              <select
                className="ap-select"
                value={encodeModelKey(settings?.memoryModel)}
                onChange={(e) => {
                  const spec = decodeModelKey(e.target.value) ?? null;
                  void clientStore.patchSettings({ memoryModel: spec });
                }}
              >
                <option value="">跟随巡检/子任务模型</option>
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
            </label>

            {catalog?.skills && catalog.skills.length > 0 && (
              <div className="ap-inline-field">
                <span>常用技能</span>
                <div className="ap-pills">
                  {catalog.skills.slice(0, 6).map((sk) => {
                    const on = (settings?.enabledSkills ?? []).includes(sk.name);
                    return (
                      <button
                        key={sk.name}
                        type="button"
                        className={`ap-btn ap-btn-sm${on ? ' ap-btn-primary' : ''}`}
                        title={sk.description}
                        onClick={() => toggleDefaultSkill(sk.name)}
                      >
                        {sk.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 5-Column Auto-Collapsing Kanban Grid */}
      <div className="ap-kanban">
        {columns.map((col) => {
          const total = col.items.length + col.native.length;
          const collapsed = total === 0;
          return (
            <section
              key={col.key}
              className={`ap-col ${collapsed ? 'collapsed' : 'expanded'}`}
              data-column={col.key}
              data-collapsed={collapsed ? 'true' : 'false'}
              title={collapsed ? `${col.title}（空列自动折叠）` : undefined}
              aria-label={`${col.title} (${total})`}
            >
              <header className="ap-col-head">
                <span className={`ap-dot ${col.dotClass}`} />
                <span className="ap-col-title">{col.title}</span>
                <span className="ap-col-count">{total}</span>
              </header>
              <div className="ap-col-body">
                {col.items.map((t) => (
                  <TaskCard key={t.id} task={t} openSession={openSession} />
                ))}
                {col.native.map((n) => (
                  <NativePendingCard key={n.sessionId} item={n} openSession={openSession} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
