import { memo, useEffect, useMemo, useState } from 'react';
import * as api from '../api.ts';
import { clientStore, useAutopilotStore } from '../store.ts';
import type {
  MemoryFileEntry,
  MemoryGitCommit,
  MemoryProposalAction,
  MemoryProposalCard,
  MemorySearchHit,
  MemoryTidyReport,
} from '../types.ts';
import { DshSelect, type DshSelectOption } from './DshPrimitives.tsx';
import { CheckIcon, ClockIcon, LayersIcon, RefreshIcon, SearchIcon, SparklesIcon, XIcon } from './Icons.tsx';
import { MemoryContextPanel } from './MemoryContextPanel.tsx';

const PROTECTED_FILES = new Set([
  'long_term/global/persona.md',
  'long_term/global/user_profile.md',
  'long_term/global/proactive_policy.md',
  'runtime/orchestrator/dispatch_state.md',
]);

const TRACK_OPTIONS: DshSelectOption[] = [
  { value: 'all', label: '全部轨道' },
  { value: 'long_term', label: '长期 B (long_term)' },
  { value: 'runtime', label: '运行 A (runtime)' },
];

const PROPOSAL_ACTION_OPTIONS: DshSelectOption[] = [
  { value: 'append', label: '追加 (append)' },
  { value: 'replace_section', label: '替换节' },
  { value: 'new_file', label: '新建 / 覆盖文件' },
];

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso;
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const ProposalCardRow = memo(function ProposalCardRow({
  card,
  onError,
  onApproved,
  onRejected,
}: {
  card: MemoryProposalCard;
  onError: (msg: string) => void;
  onApproved: (msg: string) => void;
  onRejected: (msg: string) => void;
}) {
  const [content, setContent] = useState(card.content);
  const [target, setTarget] = useState(card.suggestedTarget);
  const [section, setSection] = useState(card.suggestedSection ?? '');
  const [action, setAction] = useState<MemoryProposalAction>(card.action);
  const [showEvidence, setShowEvidence] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setContent(card.content);
    setTarget(card.suggestedTarget);
    setSection(card.suggestedSection ?? '');
    setAction(card.action);
  }, [card]);

  const handleApprove = async () => {
    if (busy || !content.trim() || !target.trim()) return;
    setBusy(true);
    try {
      const res = await clientStore.approveProposal(card.candidateId, {
        target: target.trim(),
        section: section.trim() || undefined,
        action,
        content: content.trim(),
      });
      onApproved(
        `已批准 ${card.candidateId} → ${res.target}${res.commitHash ? ` (git ${res.commitHash})` : ''}`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await clientStore.rejectProposal(card.candidateId);
      onRejected(`已丢弃并归档提案 ${card.candidateId}`);
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ap-mem-card" data-proposal-id={card.candidateId}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11.5, opacity: 0.78, flexWrap: 'wrap' }}>
        <span>
          <strong>{card.candidateId}</strong> · 来源：{card.sourceSession}
        </span>
        <span>{formatShortTime(card.createdAt)}</span>
      </div>

      <textarea
        className="ap-textarea"
        rows={2}
        value={content}
        onChange={(e) => setContent(e.target.value)}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 2fr) minmax(120px, 1fr) 150px', gap: 6, alignItems: 'center' }}>
        <input
          className="ap-input"
          list="ap-long-term-paths"
          placeholder="目标 .md 路径（如 long_term/global/user_profile.md）"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          style={{ fontSize: 12 }}
        />
        <input
          className="ap-input"
          placeholder="可选章节（如 ## 缓存策略）"
          value={section}
          onChange={(e) => setSection(e.target.value)}
          style={{ fontSize: 12 }}
        />
        <DshSelect
          variant="subtle"
          align="end"
          ariaLabel="提案写入方式"
          value={action}
          options={PROPOSAL_ACTION_OPTIONS}
          onChange={(val) => setAction(val as MemoryProposalAction)}
        />
      </div>

      {card.evidence && (
        <div>
          <button
            type="button"
            className="ap-btn ap-btn-sm ap-btn-ghost"
            onClick={() => setShowEvidence((v) => !v)}
          >
            {showEvidence ? '收起原文依据' : '查看原文依据'}
          </button>
          {showEvidence && (
            <pre className="ap-preview-box" style={{ marginTop: 6, maxHeight: 110 }}>
              {card.evidence}
            </pre>
          )}
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="ap-btn ap-btn-sm ap-btn-primary"
          disabled={busy || !content.trim() || !target.trim()}
          onClick={() => void handleApprove()}
        >
          <CheckIcon size={12} />
          <span>批准入库并 Commit</span>
        </button>
        <button
          type="button"
          className="ap-btn ap-btn-sm ap-btn-danger"
          style={{ marginLeft: 'auto' }}
          disabled={busy}
          onClick={() => void handleReject()}
        >
          丢弃
        </button>
      </div>
    </div>
  );
});

const MemoryFileTree = memo(function MemoryFileTree({
  groups,
  selectedPath,
  workspaceTitleMap,
  onSelect,
}: {
  groups: ReadonlyArray<readonly [string, MemoryFileEntry[]]>;
  selectedPath: string;
  workspaceTitleMap: ReadonlyMap<string, string>;
  onSelect: (relPath: string) => void;
}) {
  return (
    <div className="ap-md-tree" data-md-index="">
      {groups.length === 0 ? (
        <div className="ap-empty-hint" style={{ padding: '12px 6px' }}>当前筛选条件下无匹配文件。</div>
      ) : (
        groups.map(([key, entries]) => (
          <details key={key} open>
            <summary className="ap-md-group-label">
              {workspaceTitleMap.get(key) || key} ({entries.length})
            </summary>
            {entries.map((f) => (
              <button
                key={f.relPath}
                type="button"
                title={f.summary}
                className={`ap-md-item${selectedPath === f.relPath ? ' active' : ''}`}
                onClick={() => onSelect(f.relPath)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, width: '100%' }}>
                  <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500 }}>
                    {f.title}
                  </strong>
                  <span className="ap-pill" style={{ fontSize: 10.5, padding: '0 5px', flexShrink: 0 }}>
                    {f.track === 'long_term' ? '长期 B' : '运行 A'}
                  </span>
                </div>
                <span className="ap-md-path">{f.relPath}</span>
              </button>
            ))}
          </details>
        ))
      )}
    </div>
  );
});

/**
 * Isolated editor pane: keeps draft keystroke state strictly local so typing never re-renders
 * the surrounding file tree, proposal cards, or MemoryHub sections.
 */
const MemoryEditorPane = memo(function MemoryEditorPane({
  selectedPath,
  activeEntry,
  reloadNonce,
  gitHistory,
  showGitHistory,
  loadingGit,
  onSelectPath,
  onStatusMsg,
  onReloadLibrary,
  onRevertCommit,
}: {
  selectedPath: string;
  activeEntry?: MemoryFileEntry;
  reloadNonce: number;
  gitHistory: readonly MemoryGitCommit[];
  showGitHistory: boolean;
  loadingGit: boolean;
  onSelectPath: (path: string) => void;
  onStatusMsg: (msg: string | null) => void;
  onReloadLibrary: () => Promise<void>;
  onRevertCommit: (hash: string, relPath?: string) => void;
}) {
  const [editorContent, setEditorContent] = useState('');
  const [originalContent, setOriginalContent] = useState('');
  const [selectedAbsPath, setSelectedAbsPath] = useState('');
  const [loadingFile, setLoadingFile] = useState(false);
  const [savingFile, setSavingFile] = useState(false);
  const [renamePath, setRenamePath] = useState<string | null>(null);
  const [commitDiff, setCommitDiff] = useState<{ hash: string; diff: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!selectedPath) {
      setEditorContent('');
      setOriginalContent('');
      setSelectedAbsPath('');
      return;
    }
    let cancelled = false;
    setRenamePath(null);
    setSelectedAbsPath('');
    setEditorContent('');
    setOriginalContent('');
    setLoadingFile(true);
    api
      .readMemoryFile(selectedPath)
      .then((res) => {
        if (cancelled) return;
        setEditorContent(res.content);
        setOriginalContent(res.content);
        setSelectedAbsPath(res.absPath);
      })
      .catch((err) => {
        if (cancelled) return;
        onStatusMsg(`读取失败：${err instanceof Error ? err.message : String(err)}`);
      })
      .finally(() => {
        if (!cancelled) setLoadingFile(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPath, reloadNonce, onStatusMsg]);

  const isDirty = editorContent !== originalContent;

  const handleSaveFile = async () => {
    if (!selectedPath || savingFile) return;
    setSavingFile(true);
    onStatusMsg(null);
    try {
      const res = await clientStore.saveMemoryMarkdown(selectedPath, editorContent);
      setOriginalContent(editorContent);
      onStatusMsg(
        `已保存 ${res.relPath}${res.commitHash ? `（long_term 自动 Git Commit: ${res.commitHash}）` : ''}，filememo 缓存已即时刷新`,
      );
    } catch (err) {
      onStatusMsg(`保存失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSavingFile(false);
    }
  };

  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText(selectedAbsPath);
      onStatusMsg(`已复制本机路径：${selectedAbsPath}`);
    } catch (err) {
      onStatusMsg(`复制失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleDeleteFile = async () => {
    if (!window.confirm(`确定删除记忆文件「${selectedPath}」吗？`)) return;
    setBusy(true);
    try {
      await api.deleteMemoryFile(selectedPath);
      await onReloadLibrary();
      onSelectPath('');
      onStatusMsg(`已删除 ${selectedPath}`);
    } catch (err) {
      onStatusMsg(`删除失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamePath?.trim() || busy) return;
    setBusy(true);
    try {
      const to = renamePath.trim();
      const file = await api.renameMemoryFile(selectedPath, to);
      onSelectPath(file.relPath);
      setRenamePath(null);
      await onReloadLibrary();
      onStatusMsg(`已重命名为 ${to}`);
    } catch (err) {
      onStatusMsg(`重命名失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <strong style={{ fontSize: 13.5, fontWeight: 500 }}>
            {selectedPath || '请从左侧选择一份 .md 记忆文件'}
          </strong>
          {activeEntry && (
            <span style={{ fontSize: 11.5, color: 'var(--dsw-alias-label-tertiary, gray)' }}>
              {activeEntry.track === 'long_term' ? '长期记忆 · 保存自动 Git Commit' : '运行态面板 · 不入 Git'} · 更新于{' '}
              {formatShortTime(activeEntry.updatedAt)}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="ap-btn ap-btn-sm ap-btn-ghost"
            disabled={!activeEntry || PROTECTED_FILES.has(selectedPath) || isDirty || busy || savingFile}
            onClick={() => setRenamePath(selectedPath)}
          >
            重命名
          </button>
          <button
            type="button"
            className="ap-btn ap-btn-sm ap-btn-danger"
            disabled={!activeEntry || PROTECTED_FILES.has(selectedPath) || isDirty || busy || savingFile}
            onClick={() => void handleDeleteFile()}
          >
            删除文件
          </button>
          {selectedAbsPath && (
            <button type="button" className="ap-btn ap-btn-sm ap-btn-ghost" onClick={() => void handleCopyPath()}>
              复制路径
            </button>
          )}
          <button
            type="button"
            className="ap-btn ap-btn-sm ap-btn-ghost"
            disabled={!isDirty || savingFile}
            onClick={() => setEditorContent(originalContent)}
          >
            还原
          </button>
          <button
            type="button"
            className="ap-btn ap-btn-sm ap-btn-primary"
            disabled={!selectedPath || !isDirty || savingFile}
            onClick={() => void handleSaveFile()}
          >
            {savingFile ? '保存中…' : '保存更改'}
          </button>
        </div>
      </div>

      {renamePath !== null && (
        <form className="ap-toolbar-row" onSubmit={(e) => void handleRenameSubmit(e)}>
          <input
            className="ap-input"
            style={{ flex: 1 }}
            aria-label="新文件路径"
            value={renamePath}
            onChange={(e) => setRenamePath(e.target.value)}
          />
          <button
            type="submit"
            className="ap-btn ap-btn-sm ap-btn-primary"
            disabled={busy || !renamePath.trim() || renamePath.trim() === selectedPath}
          >
            应用重命名
          </button>
          <button type="button" className="ap-btn ap-btn-sm ap-btn-ghost" onClick={() => setRenamePath(null)}>
            取消
          </button>
        </form>
      )}

      {loadingFile ? (
        <div className="ap-placeholder-box" style={{ margin: 0 }}>正在加载文件内容…</div>
      ) : (
        <textarea
          className="ap-textarea ap-md-editor"
          value={editorContent}
          disabled={!selectedAbsPath || savingFile || busy}
          onChange={(e) => setEditorContent(e.target.value)}
          placeholder="在此直接查看或编辑 Markdown 记忆内容…"
        />
      )}

      {showGitHistory && (
        <div className="ap-mem-card">
          <strong style={{ fontSize: 12.5, fontWeight: 500 }}>long_term/ 最近 Git 版本记录</strong>
          {loadingGit ? (
            <div className="ap-empty-hint">正在加载 Git 历史…</div>
          ) : gitHistory.length === 0 ? (
            <div className="ap-empty-hint">暂无提交记录。</div>
          ) : (
            <div className="ap-git-list">
              {gitHistory.map((c) => (
                <div key={c.hash} className="ap-mem-card">
                  <div className="ap-toolbar-row">
                    <code>{c.hash}</code>
                    <span>{formatShortTime(c.date)}</span>
                    <span>{c.message}</span>
                  </div>
                  <div className="ap-toolbar-row">
                    <button
                      type="button"
                      className="ap-btn ap-btn-sm ap-btn-ghost"
                      disabled={busy}
                      onClick={() => {
                        if (commitDiff?.hash === c.hash) {
                          setCommitDiff(null);
                          return;
                        }
                        setBusy(true);
                        api
                          .getCommitDiff(c.hash)
                          .then(({ diff }) => setCommitDiff({ hash: c.hash, diff }))
                          .catch((err) => onStatusMsg(err instanceof Error ? err.message : String(err)))
                          .finally(() => setBusy(false));
                      }}
                    >
                      {commitDiff?.hash === c.hash ? '收起提交 Diff' : '查看提交 Diff'}
                    </button>
                    <button
                      type="button"
                      className="ap-btn ap-btn-sm"
                      disabled={isDirty || busy || savingFile}
                      onClick={() => onRevertCommit(c.hash)}
                    >
                      回退整个长期库
                    </button>
                    <button
                      type="button"
                      className="ap-btn ap-btn-sm"
                      disabled={isDirty || busy || savingFile || activeEntry?.track !== 'long_term'}
                      onClick={() => onRevertCommit(c.hash, selectedPath)}
                    >
                      回退当前文件
                    </button>
                  </div>
                  {commitDiff?.hash === c.hash && <pre className="ap-preview-box">{commitDiff.diff}</pre>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

export function MemoryHub() {
  const memoryLibrary = useAutopilotStore((s) => s.memoryLibrary);
  const pendingMemoryFile = useAutopilotStore((s) => s.pendingMemoryFile);

  const [selectedPath, setSelectedPath] = useState<string>('');
  const [fileReloadNonce, setFileReloadNonce] = useState(0);
  const [showGitHistory, setShowGitHistory] = useState(false);
  const [loadingGit, setLoadingGit] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [tidyReport, setTidyReport] = useState<MemoryTidyReport | null>(null);

  // Unified filter + full-text search state (single toolbar, no duplicate search boxes)
  const [filterTrack, setFilterTrack] = useState<'all' | 'long_term' | 'runtime'>('all');
  const [filterWorkspace, setFilterWorkspace] = useState('');
  const [queryText, setQueryText] = useState('');
  const [searchHits, setSearchHits] = useState<MemorySearchHit[] | null>(null);
  const [searching, setSearching] = useState(false);

  const [newCandText, setNewCandText] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [showAuditDiff, setShowAuditDiff] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const unmount = clientStore.mountMemoryHub();
    void clientStore.refreshMemoryLibrary(false);
    return unmount;
  }, []);

  useEffect(() => {
    if (pendingMemoryFile) {
      const target = clientStore.consumePendingMemoryFile();
      if (target) setSelectedPath(target);
    }
  }, [pendingMemoryFile]);

  const files = memoryLibrary.files;
  const proposals = memoryLibrary.proposals;
  const gitHistory = memoryLibrary.gitHistory;
  const audit = memoryLibrary.audit;
  const workspaceProfiles = memoryLibrary.workspaceProfiles ?? [];

  const longTermFiles = useMemo(() => files.filter((f) => f.track === 'long_term'), [files]);
  const runtimeFiles = useMemo(() => files.filter((f) => f.track === 'runtime'), [files]);
  const longTermPaths = useMemo(() => longTermFiles.map((f) => f.relPath), [longTermFiles]);

  const workspaceTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const wp of workspaceProfiles) {
      map.set(wp.wsKey, wp.title || wp.path.split('/').filter(Boolean).pop() || wp.wsKey);
    }
    return map;
  }, [workspaceProfiles]);

  const workspaceFilterOptions = useMemo<DshSelectOption[]>(() => {
    const keys = [
      ...new Set([
        ...workspaceProfiles.map((w) => w.wsKey),
        ...files.flatMap((f) => (f.workspaceId ? [f.workspaceId] : [])),
      ]),
    ];
    return [
      { value: '', label: '全部工作区' },
      { value: '__global__', label: '全局与总管' },
      ...keys.map((key) => ({ value: key, label: workspaceTitleMap.get(key) || key })),
    ];
  }, [workspaceProfiles, files, workspaceTitleMap]);

  // Unified filter applies immediately to the left .md file tree AND scopes backend content search
  const filteredFiles = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return files.filter((f) => {
      if (filterTrack !== 'all' && f.track !== filterTrack) return false;
      if (filterWorkspace === '__global__' && f.workspaceId) return false;
      if (filterWorkspace && filterWorkspace !== '__global__' && f.workspaceId !== filterWorkspace) return false;
      if (!q) return true;
      return (
        f.relPath.toLowerCase().includes(q) ||
        f.title.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q) ||
        (f.headings?.some((h) => h.toLowerCase().includes(q)) ?? false)
      );
    });
  }, [files, filterTrack, filterWorkspace, queryText]);

  const fileGroups = useMemo(() => {
    const groups = new Map<string, MemoryFileEntry[]>();
    for (const file of filteredFiles) {
      const group = file.workspaceId || (file.scope === 'orchestrator' ? '总管' : '全局');
      const groupFiles = groups.get(group) ?? [];
      groupFiles.push(file);
      groups.set(group, groupFiles);
    }
    return [...groups];
  }, [filteredFiles]);

  useEffect(() => {
    if (!selectedPath && files.length > 0) {
      const preferred =
        files.find((f) => f.relPath === 'long_term/global/user_profile.md') ?? files[0]!;
      setSelectedPath(preferred.relPath);
    }
  }, [selectedPath, files]);

  const activeEntry = useMemo(
    () => files.find((f) => f.relPath === selectedPath),
    [files, selectedPath],
  );

  const handleToggleGitHistory = async () => {
    const nextOpen = !showGitHistory;
    setShowGitHistory(nextOpen);
    if (nextOpen && gitHistory.length === 0) {
      setLoadingGit(true);
      try {
        await clientStore.loadGitHistory(20);
      } catch (err) {
        setStatusMsg(`读取 Git 历史失败：${err instanceof Error ? err.message : String(err)}`);
      } finally {
        setLoadingGit(false);
      }
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = queryText.trim();
    if (!q) {
      setSearchHits(null);
      return;
    }
    setSearching(true);
    try {
      const wsScope = filterWorkspace === '__global__' ? '' : filterWorkspace;
      const { hits } = await api.searchMemories(q, filterTrack, wsScope);
      setSearchHits(
        filterWorkspace === '__global__' ? hits.filter((h) => !h.workspaceId) : hits,
      );
    } catch (err) {
      setStatusMsg(`搜索失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSearching(false);
    }
  };

  const handleReadNow = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await clientStore.distillMemoryNow();
      if (res.mode === 'ephemeral-session') {
        const modelLabel = res.model ? `${res.model.provider}/${res.model.model}` : '默认模型';
        const batchCount = res.sessionIds?.length ?? 1;
        const batchLabel = batchCount > 1 ? `分 ${batchCount} 批，` : '';
        setStatusMsg(
          `已启动旁路记忆提炼（${batchLabel}扫描 ${res.sessionsChecked} 个会话，模型：${modelLabel}），提炼结果将自动落入下方待审提案区`,
        );
      } else if (res.mode === 'nothing-to-distill') {
        setStatusMsg('当前暂无活跃会话对话可供提炼');
      } else {
        setStatusMsg(`立即提炼完成：扫描 ${res.sessionsChecked} 个活跃会话，新增 ${res.candidatesAdded} 条提案`);
      }
    } catch (err) {
      setStatusMsg(`提炼失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setActionBusy(false);
    }
  };

  const handleTidyNow = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await clientStore.tidyMemoryLibrary();
      setTidyReport(res);
      setStatusMsg(`整理完成：清理重复提案 ${res.deduplicatedCandidates} 条，刷新 ${res.scannedFiles} 份 .md 索引`);
    } catch (err) {
      setStatusMsg(`整理失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setActionBusy(false);
    }
  };

  const handleQuickPropose = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = newCandText.trim();
    if (!text || actionBusy) return;
    setActionBusy(true);
    try {
      await clientStore.proposeMemoryCandidate({
        content: text,
        source: '记忆中心手动记录',
        suggestedLayer: 'all-projects',
      });
      await clientStore.refreshMemoryLibrary(false);
      setNewCandText('');
      setStatusMsg('已放入待审提案区 (inbox/pending/)');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setActionBusy(false);
    }
  };

  async function performAction(action: () => Promise<string>) {
    setActionBusy(true);
    setStatusMsg(null);
    try {
      const msg = await action();
      if (msg) setStatusMsg(msg);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setActionBusy(false);
    }
  }

  const updateLibrary = async () => {
    await Promise.all([clientStore.refreshMemoryLibrary(showGitHistory), clientStore.refreshSnapshot()]);
  };

  const revertCommit = (hash: string, relPath?: string) => {
    const prompt = relPath
      ? `确定将「${relPath}」回退至提交 ${hash} 吗？`
      : `确定将整个长期记忆库 (long_term/) 回退至提交 ${hash} 吗？该提交之后新增的文件将被移除（会生成新的回退提交）。`;
    if (!window.confirm(prompt)) return;
    void performAction(async () => {
      await api.revertMemoryCommit(hash, relPath);
      await updateLibrary();
      const latest = clientStore.getSnapshot().memoryLibrary.files;
      if (latest.some((file) => file.relPath === selectedPath)) {
        setFileReloadNonce((n) => n + 1);
      } else {
        setSelectedPath('');
      }
      return `已回退 ${relPath || 'long_term/'} 至 ${hash}`;
    });
  };

  const handleRevertAudit = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const nextAudit = await clientStore.revertLongTermDirty();
      const latestFiles = clientStore.getSnapshot().memoryLibrary.files;
      if (selectedPath && !latestFiles.some((f) => f.relPath === selectedPath)) {
        setSelectedPath('');
      } else if (selectedPath) {
        setFileReloadNonce((n) => n + 1);
      }
      setShowAuditDiff(!nextAudit.clean);
      setStatusMsg(nextAudit.clean ? '已回滚 long_term/ 全部未审批改动' : `回滚后仍有 ${nextAudit.dirtyFiles.length} 处改动`);
    } catch (err) {
      setStatusMsg(`回滚失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setActionBusy(false);
    }
  };

  const handleCommitAudit = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await clientStore.commitLongTermDirty();
      setShowAuditDiff(false);
      setStatusMsg(
        res.commitHash
          ? `已确认外部改动并提交 Git Commit: ${res.commitHash}`
          : '当前 long_term/ 已无待提交改动',
      );
    } catch (err) {
      setStatusMsg(`提交失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="ap-scroll-panel" data-autopilot-memory-hub="">
      <datalist id="ap-long-term-paths">
        {longTermPaths.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>

      {audit && !audit.clean && (
        <div
          className="ap-banner"
          data-long-term-audit-alert=""
          style={{
            borderColor: 'var(--dsw-alias-state-error-primary, #cf222e)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span>
              <strong>安全审计告警：</strong>检测到 <code>long_term/</code> 存在{' '}
              <strong>{audit.dirtyFiles.length}</strong> 处未经审批流的直接改动（
              {audit.dirtyFiles.map((f) => `${f.status}:${f.relPath}`).join('、')}）
            </span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {audit.diffPreview && (
                <button
                  type="button"
                  className="ap-btn ap-btn-sm ap-btn-ghost"
                  onClick={() => setShowAuditDiff((v) => !v)}
                >
                  {showAuditDiff ? '收起 Diff' : '查看 Diff'}
                </button>
              )}
              <button
                type="button"
                className="ap-btn ap-btn-sm ap-btn-danger"
                disabled={actionBusy}
                onClick={() => void handleRevertAudit()}
              >
                一键回滚
              </button>
              <button
                type="button"
                className="ap-btn ap-btn-sm ap-btn-primary"
                disabled={actionBusy}
                onClick={() => void handleCommitAudit()}
              >
                确认并 Commit
              </button>
            </div>
          </div>
          {showAuditDiff && audit.diffPreview && (
            <pre className="ap-preview-box" style={{ maxHeight: 160, margin: 0 }}>
              {audit.diffPreview}
            </pre>
          )}
        </div>
      )}

      {/* Unified Filter + Full-Text Search & Actions Bar */}
      <section className="ap-section">
        <div className="ap-toolbar-row" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="ap-pill">长期 B · {longTermFiles.length} 份</span>
            <span className="ap-pill">运行 A · {runtimeFiles.length} 份</span>
            <span className="ap-pill ap-pill-accent">待审提案 {proposals.length} 条</span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="ap-btn ap-btn-sm ap-btn-ghost" disabled={actionBusy} onClick={() => void handleReadNow()}>
              <SparklesIcon size={12} />
              <span>立即提炼</span>
            </button>
            <button type="button" className="ap-btn ap-btn-sm ap-btn-ghost" disabled={actionBusy} onClick={() => void handleTidyNow()}>
              <LayersIcon size={12} />
              <span>整理去重</span>
            </button>
            <button
              type="button"
              className="ap-btn ap-btn-sm"
              disabled={actionBusy}
              onClick={() =>
                void performAction(async () => {
                  const result = await api.consolidateMemory();
                  return `已启动智能整理会话 ${result.sessionId}，提案将进入待审区`;
                })
              }
            >
              AI 智能整理提案
            </button>
            <button
              type="button"
              className="ap-btn ap-btn-sm ap-btn-ghost"
              disabled={memoryLibrary.loading}
              onClick={() => void clientStore.refreshMemoryLibrary(showGitHistory)}
            >
              <RefreshIcon size={12} />
              <span>刷新索引</span>
            </button>
          </div>
        </div>

        {tidyReport && (
          <div className="ap-mem-card" role="status">
            <strong>整理与运行态体检</strong>
            <div>扫描 {tidyReport.scannedFiles} 份文件，归档 {tidyReport.deduplicatedCandidates} 条提案</div>
            <div>精确重复 {tidyReport.exactDuplicates} · 相似重复 {tidyReport.similarDuplicates} · 已在目标文件 {tidyReport.alreadyInTarget}</div>
            {tidyReport.runtimeWarnings.length ? (
              <ul>{tidyReport.runtimeWarnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
            ) : (
              <span>运行态体检通过</span>
            )}
          </div>
        )}

        <form onSubmit={(e) => void handleSearch(e)} className="ap-toolbar-row" data-memory-unified-search="">
          <DshSelect
            variant="subtle"
            ariaLabel="筛选记忆轨道"
            value={filterTrack}
            options={TRACK_OPTIONS}
            onChange={(val) => {
              setFilterTrack(val as typeof filterTrack);
              setSearchHits(null);
            }}
          />
          <DshSelect
            variant="subtle"
            searchable
            ariaLabel="筛选工作区"
            value={filterWorkspace}
            options={workspaceFilterOptions}
            onChange={(val) => {
              setFilterWorkspace(val);
              setSearchHits(null);
            }}
          />
          <div className="ap-search-wrap" style={{ flex: 1, width: 'auto', height: 32 }}>
            <SearchIcon size={13} />
            <input
              className="ap-search-input"
              placeholder="输入关键词实时筛选 .md，按 Enter 全文搜索正文…"
              value={queryText}
              onChange={(e) => {
                setQueryText(e.target.value);
                if (!e.target.value.trim()) setSearchHits(null);
              }}
            />
            {queryText && (
              <button
                type="button"
                className="ap-icon-btn"
                aria-label="清空"
                onClick={() => {
                  setQueryText('');
                  setSearchHits(null);
                }}
              >
                <XIcon size={12} />
              </button>
            )}
          </div>
          <button type="submit" className="ap-btn ap-btn-primary" disabled={searching || !queryText.trim()}>
            {searching ? '搜索中…' : '全文搜索'}
          </button>
        </form>

        {memoryLibrary.error && <div className="ap-card-error-text" role="alert">{memoryLibrary.error}</div>}
        {statusMsg && <div className="ap-inline-notice">{statusMsg}</div>}

        {searchHits && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 500 }}>
              <span>全文搜索命中 ({searchHits.length})</span>
              <button type="button" className="ap-btn ap-btn-sm ap-btn-ghost" onClick={() => setSearchHits(null)}>
                收起搜索结果
              </button>
            </div>
            {searchHits.length === 0 ? (
              <div className="ap-empty-hint">未找到匹配记忆。</div>
            ) : (
              searchHits.map((hit) => (
                <div key={hit.relPath} className="ap-mem-row">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 500 }}>
                      {hit.title} {hit.matchedHeading && `· ${hit.matchedHeading}`}
                    </div>
                    <div className="ap-md-path">{hit.relPath}</div>
                    <div style={{ fontSize: 11.5, opacity: 0.8, whiteSpace: 'pre-wrap' }}>{hit.snippet}</div>
                  </div>
                  <button
                    type="button"
                    className="ap-btn ap-btn-sm"
                    onClick={() => setSelectedPath(hit.relPath)}
                  >
                    打开编辑
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* Main split view: .md Index Tree (left) + Isolated Markdown Editor (right) */}
      <section className="ap-section">
        <div className="ap-section-head">
          <strong style={{ fontSize: 13.5, fontWeight: 500 }}>
            Markdown 记忆索引与在线编辑（{filteredFiles.length}/{files.length} 份 .md）
          </strong>
          <button
            type="button"
            className="ap-btn ap-btn-sm ap-btn-ghost"
            onClick={() => void handleToggleGitHistory()}
          >
            <ClockIcon size={12} />
            <span>{showGitHistory ? '收起 Git 记录' : `Git 记录${gitHistory.length ? ` (${gitHistory.length})` : ''}`}</span>
          </button>
        </div>

        <div className="ap-mem-split">
          <MemoryFileTree
            groups={fileGroups}
            selectedPath={selectedPath}
            workspaceTitleMap={workspaceTitleMap}
            onSelect={setSelectedPath}
          />

          <MemoryEditorPane
            selectedPath={selectedPath}
            activeEntry={activeEntry}
            reloadNonce={fileReloadNonce}
            gitHistory={gitHistory}
            showGitHistory={showGitHistory}
            loadingGit={loadingGit}
            onSelectPath={setSelectedPath}
            onStatusMsg={setStatusMsg}
            onReloadLibrary={updateLibrary}
            onRevertCommit={revertCommit}
          />
        </div>
      </section>

      <MemoryContextPanel />

      <section className="ap-section">
        <div className="ap-section-head">
          <strong style={{ fontSize: 13.5, fontWeight: 500 }}>记忆提案</strong>
          <div className="ap-segmented">
            <button
              type="button"
              className={`ap-seg-btn${!archiveOpen ? ' active' : ''}`}
              aria-pressed={!archiveOpen}
              onClick={() => setArchiveOpen(false)}
            >
              待审 ({proposals.length})
            </button>
            <button
              type="button"
              className={`ap-seg-btn${archiveOpen ? ' active' : ''}`}
              aria-pressed={archiveOpen}
              onClick={() => setArchiveOpen(true)}
            >
              已归档 ({memoryLibrary.archivedProposals.length})
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void handleQuickPropose(e)} style={{ display: 'flex', gap: 8 }}>
          <input
            className="ap-input"
            style={{ flex: 1 }}
            placeholder="快速记一条待审记忆提案，稍后决定写入哪份 long_term/*.md…"
            value={newCandText}
            onChange={(e) => setNewCandText(e.target.value)}
          />
          <button type="submit" className="ap-btn" disabled={actionBusy || !newCandText.trim()}>
            + 放入提案区
          </button>
        </form>

        {archiveOpen ? (
          memoryLibrary.archivedProposals.length ? (
            memoryLibrary.archivedProposals.map((card) => (
              <div key={card.candidateId} className="ap-mem-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong>
                    {card.candidateId} · {card.status === 'approved' ? '已批准' : '已丢弃'}
                  </strong>
                  <button
                    type="button"
                    className="ap-btn ap-btn-sm"
                    disabled={actionBusy}
                    onClick={() =>
                      void performAction(async () => {
                        await api.restoreMemoryProposal(card.candidateId);
                        await updateLibrary();
                        return `已放回待审：${card.candidateId}`;
                      })
                    }
                  >
                    放回待审
                  </button>
                </div>
                <span>{card.content}</span>
                <code className="ap-md-path">{card.suggestedTarget}</code>
              </div>
            ))
          ) : (
            <span className="ap-empty-hint">暂无已归档提案</span>
          )
        ) : proposals.length === 0 ? (
          <div className="ap-empty-hint">当前没有待审核的记忆提案卡片。</div>
        ) : (
          proposals.map((card) => (
            <ProposalCardRow
              key={card.candidateId}
              card={card}
              onError={setStatusMsg}
              onApproved={(msg) => {
                setStatusMsg(msg);
                setFileReloadNonce((n) => n + 1);
              }}
              onRejected={(msg) => setStatusMsg(msg)}
            />
          ))
        )}
      </section>
    </div>
  );
}
