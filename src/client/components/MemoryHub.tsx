import { useEffect, useMemo, useState } from 'react';
import * as api from '../api.ts';
import { clientStore, useAutopilotStore } from '../store.ts';
import type { MemoryFileEntry, MemoryProposalAction, MemoryProposalCard, MemorySearchHit } from '../types.ts';
import { CheckIcon, ClockIcon, LayersIcon, PlusIcon, RefreshIcon, SearchIcon, SparklesIcon } from './Icons.tsx';
import { decodeModelKey, encodeModelKey } from './helpers.ts';

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso;
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function ProposalCardRow({
  card,
  longTermPaths,
  onApproved,
  onRejected,
}: {
  card: MemoryProposalCard;
  longTermPaths: readonly string[];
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
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ap-mem-card" data-proposal-id={card.candidateId}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11, opacity: 0.78, flexWrap: 'wrap' }}>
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

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 2fr) minmax(120px, 1fr) 120px', gap: 6 }}>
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
        <select
          className="ap-select"
          value={action}
          onChange={(e) => setAction(e.target.value as MemoryProposalAction)}
          style={{ fontSize: 12 }}
        >
          <option value="append">追加 (append)</option>
          <option value="replace_section">替换节</option>
          <option value="new_file">新建文件</option>
        </select>
      </div>

      {card.evidence && (
        <div>
          <button
            type="button"
            className="ap-btn ap-btn-sm"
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
}

export function MemoryHub() {
  const memoryLibrary = useAutopilotStore((s) => s.memoryLibrary);
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const catalog = useAutopilotStore((s) => s.catalog);
  const settings = snapshot?.settings;

  const [selectedPath, setSelectedPath] = useState<string>('');
  const [fileReloadNonce, setFileReloadNonce] = useState(0);
  const [fileFilter, setFileFilter] = useState('');
  const [editorContent, setEditorContent] = useState('');
  const [originalContent, setOriginalContent] = useState('');
  const [selectedAbsPath, setSelectedAbsPath] = useState('');
  const [loadingFile, setLoadingFile] = useState(false);
  const [savingFile, setSavingFile] = useState(false);
  const [showGitHistory, setShowGitHistory] = useState(false);

  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFilePath, setNewFilePath] = useState('long_term/global/notes.md');

  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<MemorySearchHit[] | null>(null);
  const [searching, setSearching] = useState(false);

  const [newCandText, setNewCandText] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [showAuditDiff, setShowAuditDiff] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    void clientStore.refreshMemoryLibrary();
    void clientStore.ensureCatalog();
  }, []);

  const files = memoryLibrary.files;
  const proposals = memoryLibrary.proposals;
  const gitHistory = memoryLibrary.gitHistory;
  const audit = memoryLibrary.audit;
  const workspaceProfiles = memoryLibrary.workspaceProfiles ?? [];

  const longTermFiles = useMemo(() => files.filter((f) => f.track === 'long_term'), [files]);
  const runtimeFiles = useMemo(() => files.filter((f) => f.track === 'runtime'), [files]);
  const longTermPaths = useMemo(() => longTermFiles.map((f) => f.relPath), [longTermFiles]);

  const filteredFiles = useMemo(() => {
    const q = fileFilter.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) =>
        f.relPath.toLowerCase().includes(q) ||
        f.title.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q),
    );
  }, [files, fileFilter]);

  const filteredLongTerm = useMemo(() => filteredFiles.filter((f) => f.track === 'long_term'), [filteredFiles]);
  const filteredRuntime = useMemo(() => filteredFiles.filter((f) => f.track === 'runtime'), [filteredFiles]);

  useEffect(() => {
    if (!selectedPath && files.length > 0) {
      const preferred =
        files.find((f) => f.relPath === 'long_term/global/user_profile.md') ?? files[0]!;
      setSelectedPath(preferred.relPath);
    }
  }, [selectedPath, files]);

  useEffect(() => {
    if (!selectedPath) return;
    let cancelled = false;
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
        setStatusMsg(`读取失败：${err instanceof Error ? err.message : String(err)}`);
      })
      .finally(() => {
        if (!cancelled) setLoadingFile(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPath, fileReloadNonce]);

  const isDirty = editorContent !== originalContent;
  const activeEntry: MemoryFileEntry | undefined = files.find((f) => f.relPath === selectedPath);

  const handleSaveFile = async () => {
    if (!selectedPath || savingFile) return;
    setSavingFile(true);
    setStatusMsg(null);
    try {
      const res = await clientStore.saveMemoryMarkdown(selectedPath, editorContent);
      setOriginalContent(editorContent);
      setStatusMsg(
        `已保存 ${res.relPath}${res.commitHash ? `（long_term 自动 Git Commit: ${res.commitHash}）` : ''}，filememo 缓存已即时刷新`,
      );
    } catch (err) {
      setStatusMsg(`保存失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSavingFile(false);
    }
  };

  const handleCreateFile = async (e: React.FormEvent) => {
    e.preventDefault();
    const rel = newFilePath.trim();
    if (!rel || savingFile) return;
    setSavingFile(true);
    try {
      const heading = rel.split('/').pop()?.replace(/\.md$/, '') || '新记忆笔记';
      await clientStore.saveMemoryMarkdown(rel, `# ${heading}\n\n- \n`, `memory(new): create ${rel}`);
      setSelectedPath(rel);
      setNewFileOpen(false);
      setStatusMsg(`已新建 ${rel}`);
    } catch (err) {
      setStatusMsg(`新建失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSavingFile(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      setSearchHits(null);
      return;
    }
    setSearching(true);
    try {
      const { hits } = await api.searchMemories(q);
      setSearchHits(hits);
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
      await clientStore.refreshMemoryLibrary();
      setNewCandText('');
      setStatusMsg('已放入待审提案区 (inbox/pending/)');
    } finally {
      setActionBusy(false);
    }
  };

  const copyAbsPath = () => {
    if (!selectedAbsPath) return;
    void navigator.clipboard?.writeText(selectedAbsPath).then(() => {
      setStatusMsg(`已复制本机路径：${selectedAbsPath}`);
    });
  };

  const handleRevertAudit = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const audit = await clientStore.revertLongTermDirty();
      const latestFiles = clientStore.getSnapshot().memoryLibrary.files;
      if (selectedPath && !latestFiles.some((f) => f.relPath === selectedPath)) {
        setSelectedPath('');
        setEditorContent('');
        setOriginalContent('');
        setSelectedAbsPath('');
      } else if (selectedPath) {
        setFileReloadNonce((n) => n + 1);
      }
      setShowAuditDiff(!audit.clean);
      setStatusMsg(audit.clean ? '已回滚 long_term/ 全部未审批改动' : `回滚后仍有 ${audit.dirtyFiles.length} 处改动`);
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

  const handleRequestProfile = async (cwd: string, title?: string) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await clientStore.requestWorkspaceProfile(cwd, title);
      setStatusMsg(`已派发画像生成任务「${res.task.title}」，完成后提案将进入待审区 (${res.profileRelPath})`);
    } catch (err) {
      setStatusMsg(`派发画像失败：${err instanceof Error ? err.message : String(err)}`);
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

      <div className="ap-banner">
        <strong>双轨文件记忆（对齐 Magpie）· 权限分界：</strong>
        <code>runtime/</code> 为<strong>系统 A 运行态工作记忆</strong>（Agent 自行实时读写，<strong>无需审批</strong>）；
        <code>long_term/</code> 为<strong>系统 B 长期沉淀记忆</strong>（仅你编辑或审批提案入库，自动 Git 审计）；旁路提炼只写 <code>inbox/pending/</code>。
      </div>

      {workspaceProfiles.length > 0 && (
        <section className="ap-section" data-workspace-profiles="">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 12 }}>工作区项目画像 (profile.md · ≤300 tokens)</strong>
            <span style={{ fontSize: 11, opacity: 0.72 }}>经审批后常驻总管上下文，帮助总管自动选区与精准派单</span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {workspaceProfiles.map((wp) => (
              <div
                key={wp.path}
                className="ap-chip"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 8px' }}
              >
                <span title={wp.path}>{wp.title || wp.path}</span>
                <span style={{ opacity: 0.7 }}>{wp.hasProfile ? '已入库' : '缺失'}</span>
                {wp.hasProfile ? (
                  <button
                    type="button"
                    className="ap-btn ap-btn-sm ap-btn-ghost"
                    style={{ padding: '1px 6px', fontSize: 11 }}
                    onClick={() => setSelectedPath(wp.profileRelPath)}
                  >
                    查看
                  </button>
                ) : null}
                <button
                  type="button"
                  className="ap-btn ap-btn-sm ap-btn-ghost"
                  style={{ padding: '1px 6px', fontSize: 11 }}
                  disabled={actionBusy}
                  onClick={() => void handleRequestProfile(wp.path, wp.title)}
                >
                  {wp.hasProfile ? '刷新提案' : '生成画像提案'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Magpie-style top action & search bar */}
      <section className="ap-section">
        <div className="ap-toolbar-row" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="ap-pill">长期记忆 {longTermFiles.length} 份</span>
            <span className="ap-pill">运行态 {runtimeFiles.length} 份</span>
            <span className="ap-pill ap-pill-accent">待审提案 {proposals.length} 条</span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <label className="ap-inline-field" style={{ gap: 4 }}>
              <span style={{ fontSize: 11 }}>记忆模型</span>
              <select
                className="ap-select"
                style={{ fontSize: 11, height: 26, padding: '2px 6px' }}
                data-memory-model-select=""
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
              className="ap-btn ap-btn-sm ap-btn-ghost"
              disabled={memoryLibrary.loading}
              onClick={() => void clientStore.refreshMemoryLibrary()}
            >
              <RefreshIcon size={12} />
              <span>刷新索引</span>
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void handleSearch(e)} style={{ display: 'flex', gap: 8 }}>
          <div className="ap-search-wrap" style={{ flex: 1, width: 'auto', height: 32 }}>
            <SearchIcon size={13} />
            <input
              className="ap-search-input"
              placeholder="搜索记忆内容、规则或 .md 文件路径…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button type="submit" className="ap-btn ap-btn-primary" disabled={searching}>
            {searching ? '搜索中…' : '搜索'}
          </button>
          {searchHits && (
            <button
              type="button"
              className="ap-btn ap-btn-ghost"
              onClick={() => {
                setSearchQuery('');
                setSearchHits(null);
              }}
            >
              清空
            </button>
          )}
        </form>

        {statusMsg && (
          <div style={{ fontSize: 12, color: 'var(--dsw-alias-brand-primary, #1f6feb)' }}>{statusMsg}</div>
        )}

        {searchHits && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 600 }}>搜索命中 ({searchHits.length})</div>
            {searchHits.length === 0 ? (
              <div style={{ fontSize: 12, opacity: 0.7 }}>未找到匹配记忆。</div>
            ) : (
              searchHits.map((hit) => (
                <div key={`${hit.path}-${hit.slug}`} className="ap-mem-row">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600 }}>{hit.title}</div>
                    <div style={{ fontSize: 11, opacity: 0.8, whiteSpace: 'pre-wrap' }}>{hit.snippet}</div>
                  </div>
                  {hit.path.endsWith('.md') && (hit.path.startsWith('long_term/') || hit.path.startsWith('runtime/')) && (
                    <button
                      type="button"
                      className="ap-btn ap-btn-sm"
                      onClick={() => setSelectedPath(hit.path)}
                    >
                      打开编辑
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* Main split view: .md Index Tree (left) + Live Markdown Editor (right) */}
      <section className="ap-section">
        <div className="ap-section-head">
          <strong style={{ fontSize: 13 }}>Markdown 记忆索引与在线编辑（{files.length} 份 .md）</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="ap-btn ap-btn-sm ap-btn-ghost" onClick={() => setNewFileOpen((v) => !v)}>
              <PlusIcon size={12} />
              <span>新建 .md</span>
            </button>
            <button type="button" className="ap-btn ap-btn-sm ap-btn-ghost" onClick={() => setShowGitHistory((v) => !v)}>
              <ClockIcon size={12} />
              <span>Git 记录 ({gitHistory.length})</span>
            </button>
          </div>
        </div>

        {newFileOpen && (
          <form onSubmit={(e) => void handleCreateFile(e)} style={{ display: 'flex', gap: 8 }}>
            <input
              className="ap-input"
              style={{ flex: 1, fontSize: 12 }}
              placeholder="例如：long_term/global/coding-style.md 或 long_term/workspaces/myproj/knowledge/arch.md"
              value={newFilePath}
              onChange={(e) => setNewFilePath(e.target.value)}
            />
            <button type="submit" className="ap-btn ap-btn-sm ap-btn-primary" disabled={savingFile}>
              创建
            </button>
          </form>
        )}

        <div className="ap-mem-split">
          {/* Left: .md index list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <input
              className="ap-input"
              style={{ fontSize: 12 }}
              placeholder="筛选 .md 索引…"
              value={fileFilter}
              onChange={(e) => setFileFilter(e.target.value)}
            />
            <div className="ap-md-tree" data-md-index="">
              <div className="ap-md-group-label">系统 B · 长期沉淀记忆 (long_term/)</div>
              {filteredLongTerm.map((f) => (
                <button
                  key={f.relPath}
                  type="button"
                  className={`ap-md-item${selectedPath === f.relPath ? ' active' : ''}`}
                  onClick={() => setSelectedPath(f.relPath)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 12, fontWeight: 600 }}>
                    <span>{f.title}</span>
                    <span style={{ opacity: 0.65, fontWeight: 400, fontSize: 11 }}>{f.lineCount} 行</span>
                  </div>
                  <div className="ap-md-path">{f.relPath}</div>
                  {f.summary && (
                    <div style={{ fontSize: 11, opacity: 0.78, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {f.summary}
                    </div>
                  )}
                </button>
              ))}

              <div className="ap-md-group-label" style={{ marginTop: 6 }}>系统 A · 运行态工作记忆 (runtime/)</div>
              {filteredRuntime.map((f) => (
                <button
                  key={f.relPath}
                  type="button"
                  className={`ap-md-item${selectedPath === f.relPath ? ' active' : ''}`}
                  onClick={() => setSelectedPath(f.relPath)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 12, fontWeight: 600 }}>
                    <span>{f.title}</span>
                    <span style={{ opacity: 0.65, fontWeight: 400, fontSize: 11 }}>{f.lineCount} 行</span>
                  </div>
                  <div className="ap-md-path">{f.relPath}</div>
                  {f.summary && (
                    <div style={{ fontSize: 11, opacity: 0.78, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {f.summary}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Right: inline Markdown viewer & editor */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <strong style={{ fontSize: 13 }}>{selectedPath || '请从左侧选择一份 .md 记忆文件'}</strong>
                {activeEntry && (
                  <span style={{ fontSize: 11, opacity: 0.72 }}>
                    {activeEntry.track === 'long_term' ? '长期记忆 · 保存自动 Git Commit' : '运行态面板 · 不入 Git'} · 更新于{' '}
                    {formatShortTime(activeEntry.updatedAt)}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {selectedAbsPath && (
                  <button type="button" className="ap-btn ap-btn-sm ap-btn-ghost" onClick={copyAbsPath}>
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

            {loadingFile ? (
              <div className="ap-placeholder-box">正在加载文件内容…</div>
            ) : (
              <textarea
                className="ap-textarea ap-md-editor"
                value={editorContent}
                onChange={(e) => setEditorContent(e.target.value)}
                placeholder="在此直接查看或编辑 Markdown 记忆内容…"
              />
            )}

            {showGitHistory && (
              <div className="ap-mem-card">
                <strong style={{ fontSize: 12 }}>long_term/ 最近 Git 版本记录</strong>
                {gitHistory.length === 0 ? (
                  <div style={{ fontSize: 11, opacity: 0.7 }}>暂无提交记录。</div>
                ) : (
                  <div className="ap-git-list">
                    {gitHistory.map((c) => (
                      <div key={c.hash} style={{ display: 'flex', gap: 8 }}>
                        <code>{c.hash}</code>
                        <span style={{ opacity: 0.75 }}>{formatShortTime(c.date)}</span>
                        <span style={{ flex: 1 }}>{c.message}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Sidecar Proposal Cards (inbox/pending/) */}
      <section className="ap-section">
        <div className="ap-section-head">
          <strong style={{ fontSize: 13 }}>旁路提案审核区（inbox/pending/ · {proposals.length} 条待审）</strong>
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

        {proposals.length === 0 ? (
          <div style={{ opacity: 0.7, fontSize: 12 }}>当前没有待审核的记忆提案卡片。</div>
        ) : (
          proposals.map((card) => (
            <ProposalCardRow
              key={card.candidateId}
              card={card}
              longTermPaths={longTermPaths}
              onApproved={(msg) => {
                setStatusMsg(msg);
                if (!isDirty && selectedPath) setFileReloadNonce((n) => n + 1);
              }}
              onRejected={(msg) => setStatusMsg(msg)}
            />
          ))
        )}
      </section>
    </div>
  );
}
