import { useEffect, useMemo, useState } from 'react';
import { getBootstrapStatus, runBootstrap } from '../api.ts';
import { clientStore, useAutopilotStore } from '../store.ts';
import type { BootstrapStatus } from '../types.ts';
import { DshSelect, DshSwitch, type DshSelectGroup, type DshSelectOption } from './DshPrimitives.tsx';
import { ExternalLinkIcon, RefreshIcon, SparklesIcon } from './Icons.tsx';
import { decodeModelKey, encodeModelKey, shortPath } from './helpers.ts';

const MODEL_ROLES = [
  ['masterModel', '总管助理', '负责统筹多工作区与拆派任务', '跟随 DSH 全局'],
  ['workerDefaultModel', '子任务默认', '新建看板子会话默认使用的模型', '跟随 DSH 全局'],
  ['triageModel', '巡检分诊', '后台低成本临时会话，过滤无关噪声', '跟随子任务默认模型'],
  ['memoryModel', '记忆整理与画像', '旁路记忆提炼与项目画像生成模型', '跟随巡检 / 子任务模型'],
] as const;

export function AutopilotSettingsSection({
  openMemoryFile,
}: {
  openMemoryFile?: (relPath: string) => void;
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const catalog = useAutopilotStore((s) => s.catalog);
  const catalogError = useAutopilotStore((s) => s.catalogError);
  const loadError = useAutopilotStore((s) => s.error);

  const [bootstrapBusy, setBootstrapBusy] = useState(false);
  const [profileBusyCwd, setProfileBusyCwd] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<BootstrapStatus | null>(null);

  useEffect(() => {
    let active = true;
    void clientStore.ensureCatalog();
    getBootstrapStatus().then(
      (value) => { if (active) setStatus(value); },
      (error: Error) => { if (active) setMessage(error.message); },
    );
    return () => { active = false; };
  }, []);

  const workspaceOptions = useMemo<DshSelectOption[]>(() => {
    const map = new Map<string, string>();
    const add = (path?: string, title?: string) => {
      if (!path?.trim() || map.has(path)) return;
      map.set(path, title && title !== path ? `${title} (${shortPath(path)})` : shortPath(path));
    };
    for (const w of snapshot?.workspaces ?? []) add(w.path, w.title);
    for (const w of catalog?.workspaces ?? []) add(w.path, w.title);
    if (snapshot?.settings.defaultCwd) add(snapshot.settings.defaultCwd);
    if (snapshot?.defaultCwd) add(snapshot.defaultCwd);
    for (const t of snapshot?.tasks ?? []) add(t.cwd);
    return [...map.entries()].map(([value, label]) => ({ value, label, description: value }));
  }, [snapshot, catalog]);

  const modelGroupsFor = (fallback: string): DshSelectGroup[] => {
    const groups: DshSelectGroup[] = [{ label: '', options: [{ value: '', label: fallback }] }];
    for (const group of catalog?.models?.groups ?? []) {
      groups.push({
        label: group.name || group.id,
        options: group.models.map((m) => ({
          value: `${group.id}/${m.id}`,
          label: m.name || m.id,
          description: `${group.id}/${m.id}`,
        })),
      });
    }
    return groups;
  };

  const patch = async (values: Record<string, unknown>) => {
    setMessage('');
    try {
      await clientStore.patchSettings(values);
    } catch (error) {
      setMessage(`保存失败：${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const runBootstrapAction = async (generateMissingProfiles: boolean, ensureMaster: boolean, okText: string) => {
    if (bootstrapBusy) return;
    setBootstrapBusy(true);
    setMessage('');
    try {
      const next = await runBootstrap(generateMissingProfiles, ensureMaster);
      setStatus(next);
      setMessage(okText);
    } catch (error) {
      setMessage(`操作失败：${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBootstrapBusy(false);
    }
  };

  const handleRequestProfile = async (cwd: string, title?: string) => {
    if (profileBusyCwd) return;
    setProfileBusyCwd(cwd);
    setMessage('');
    try {
      const res = await clientStore.requestWorkspaceProfile(cwd, title);
      setMessage(`已派发画像生成任务「${res.task.title}」，完成后提案将进入记忆中心待审区`);
      setStatus(await getBootstrapStatus());
    } catch (error) {
      setMessage(`派发画像失败：${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setProfileBusyCwd(null);
    }
  };

  if (!snapshot) {
    return <div className="ap-placeholder-box">{loadError || '正在读取自动挡设置…'}</div>;
  }

  const { settings } = snapshot;
  const workspaces = status?.workspaces ?? [];
  const missingProfileCount = workspaces.filter((ws) => !ws.profileReady && !ws.pendingProfileProposal).length;

  return (
    <div className="ap-settings" data-autopilot-settings="">
      <header className="ap-set-header">
        <h2 className="ap-set-title">自动挡</h2>
        <p className="ap-set-intro">
          集中配置总管调度、角色模型、双轨文件记忆，以及 0-Token 工作区记忆模板初始化与项目画像。
        </p>
      </header>

      {/* Group 1: Workspace & Scheduling */}
      <section className="ap-set-group">
        <div className="ap-set-group-title">工作区与调度</div>
        <div className="ap-set-card">
          <div className="ap-set-row">
            <div className="ap-set-row-text">
              <span className="ap-set-row-title">由总管自动选择工作区</span>
              <span className="ap-set-row-desc">派发任务未指定目录时，由总管结合工作区画像自动匹配最合适的项目目录</span>
            </div>
            <div className="ap-set-control">
              <DshSwitch
                ariaLabel="由总管自动选择工作区"
                checked={settings.autoSelectWorkspace !== false}
                onChange={(checked) => void patch({ autoSelectWorkspace: checked })}
              />
            </div>
          </div>

          {settings.autoSelectWorkspace === false && (
            <div className="ap-set-row">
              <div className="ap-set-row-text">
                <span className="ap-set-row-title">默认目录</span>
                <span className="ap-set-row-desc">新建子任务时默认落入的工作区目录</span>
              </div>
              <div className="ap-set-control">
                <DshSelect
                  className="ap-set-select"
                  align="end"
                  searchable
                  ariaLabel="默认目录"
                  value={settings.defaultCwd || snapshot.defaultCwd}
                  options={workspaceOptions}
                  onChange={(value) => void patch({ defaultCwd: value })}
                />
              </div>
            </div>
          )}

          <div className="ap-set-row">
            <div className="ap-set-row-text">
              <span className="ap-set-row-title">开启巡检分诊</span>
              <span className="ap-set-row-desc">后台心跳与外部事件先经临时分诊会话过滤，仅必要时唤醒总管</span>
            </div>
            <div className="ap-set-control">
              <DshSwitch
                ariaLabel="开启巡检分诊"
                checked={settings.triageEnabled !== false}
                onChange={(checked) => void patch({ triageEnabled: checked })}
              />
            </div>
          </div>

          <div className="ap-set-row">
            <div className="ap-set-row-text">
              <span className="ap-set-row-title">子任务完成时唤醒总管</span>
              <span className="ap-set-row-desc">关闭时结果直接浮回看板待验收，不额外消耗总管上下文</span>
            </div>
            <div className="ap-set-control">
              <DshSwitch
                ariaLabel="子任务完成时唤醒总管"
                checked={settings.wakeMasterOnWorkerDone}
                onChange={(checked) => void patch({ wakeMasterOnWorkerDone: checked })}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Group 2: Role Models */}
      <section className="ap-set-group">
        <div className="ap-set-group-head">
          <span className="ap-set-group-title">角色模型</span>
          {catalogError && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12 }} role="alert">
              <span style={{ color: 'var(--dsw-alias-state-error-primary, #cf222e)' }}>
                模型目录读取失败 · {catalogError}
              </span>
              <button
                type="button"
                className="ap-btn ap-btn-sm"
                onClick={() => void clientStore.refreshCatalog()}
              >
                重试读取
              </button>
            </div>
          )}
        </div>
        <div className="ap-set-card">
          {MODEL_ROLES.map(([key, label, desc, fallback]) => (
            <div key={key} className="ap-set-row">
              <div className="ap-set-row-text">
                <span className="ap-set-row-title">{label}</span>
                <span className="ap-set-row-desc">{desc}</span>
              </div>
              <div className="ap-set-control">
                <DshSelect
                  className="ap-set-select"
                  align="end"
                  searchable
                  disabled={!catalog}
                  ariaLabel={label}
                  value={encodeModelKey(settings[key])}
                  groups={modelGroupsFor(fallback)}
                  onChange={(value) => void patch({ [key]: decodeModelKey(value) ?? null })}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Group 3: Dual-Track File Memory (merged banner + memory skill switch; global skills removed per A1) */}
      <section className="ap-set-group">
        <div className="ap-set-group-title">双轨文件记忆</div>
        <div className="ap-set-card">
          <div className="ap-set-row">
            <div className="ap-set-row-text">
              <span className="ap-set-row-title">向总管和子任务注入 autopilot-memory</span>
              <span className="ap-set-row-desc">
                同时保留在 DSH 全局 <code>/</code> 技能菜单；单任务额外技能可在看板新建任务或详情抽屉中按需添加
              </span>
            </div>
            <div className="ap-set-control">
              <DshSwitch
                ariaLabel="向总管和子任务注入 autopilot-memory"
                checked={settings.memorySkillEnabled !== false}
                onChange={(checked) => void patch({ memorySkillEnabled: checked })}
              />
            </div>
          </div>

          <div className="ap-set-row">
            <div className="ap-set-info-box" style={{ padding: 0 }} data-dual-memory-guide="">
              <strong>权限分界（对齐 Magpie）：</strong>
              <code>runtime/</code> 为<strong>系统 A 运行态工作记忆</strong>（<code>dispatch_state.md</code> /{' '}
              <code>board.md</code> / <code>scratchpad.md</code>，Agent 自行实时读写、无需审批）；
              <code>long_term/</code> 为<strong>系统 B 长期沉淀记忆</strong>（<code>profile.md</code> /{' '}
              <code>rules.md</code> / 全局画像，仅你手动编辑或审批提案入库，自动 Git 审计）；旁路提炼只写{' '}
              <code>inbox/pending/</code>。
            </div>
          </div>
        </div>
      </section>

      {/* Group 4: Zero-Token Initialization & Workspace Profiles (merged from MemoryHub + Bootstrap) */}
      <section className="ap-set-group" data-workspace-profiles="">
        <div className="ap-set-group-head">
          <span className="ap-set-group-title">初始化与工作区记忆</span>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ap-btn ap-btn-sm ap-btn-ghost"
              disabled={bootstrapBusy}
              onClick={() =>
                void (async () => {
                  setBootstrapBusy(true);
                  try {
                    setStatus(await getBootstrapStatus());
                  } catch (err) {
                    setMessage(err instanceof Error ? err.message : String(err));
                  } finally {
                    setBootstrapBusy(false);
                  }
                })()
              }
            >
              <RefreshIcon size={12} />
              <span>刷新自检</span>
            </button>
            {missingProfileCount > 0 && (
              <button
                type="button"
                className="ap-btn ap-btn-sm"
                disabled={bootstrapBusy}
                onClick={() =>
                  void runBootstrapAction(
                    true,
                    false,
                    `已为 ${missingProfileCount} 个待填充工作区派发 AI 画像生成任务`,
                  )
                }
              >
                <SparklesIcon size={12} />
                <span>AI 填充缺失画像 ({missingProfileCount})</span>
              </button>
            )}
            <button
              type="button"
              className="ap-btn ap-btn-sm ap-btn-primary"
              disabled={bootstrapBusy}
              onClick={() =>
                void runBootstrapAction(
                  false,
                  true,
                  '已完成 0-Token 初始化：全部工作区 4 份记忆模板与总管会话均已就绪',
                )
              }
            >
              {bootstrapBusy ? '初始化中…' : '一键初始化 (0 Token)'}
            </button>
          </div>
        </div>

        <div className="ap-set-card">
          <div className="ap-set-row">
            <div className="ap-set-row-text">
              <span className="ap-set-row-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <span className={`ap-status-dot ${status?.masterReady ? 'ap-status-dot-ok' : 'ap-status-dot-muted'}`} />
                <span>总管助理会话</span>
              </span>
              <span className="ap-set-row-desc">
                {status?.masterReady
                  ? '已就绪 · 全局 4 份记忆文件与工作区 4 份模板（profile / rules / board / scratchpad）支持 0-Token 一键补齐'
                  : '尚未初始化 · 点击「一键初始化 (0 Token)」即可补齐全部骨架文件与总管会话'}
              </span>
            </div>
            <span className={`ap-pill${status?.masterReady ? ' ap-pill-ok' : ''}`}>
              {status?.masterReady ? '已就绪' : '未创建'}
            </span>
          </div>

          {workspaces.length === 0 ? (
            <div className="ap-set-row">
              <span className="ap-set-row-desc">暂未检测到已注册工作区，在 DSH 添加项目目录后会自动出现于此。</span>
            </div>
          ) : (
            workspaces.map((ws) => {
              const templateCount =
                Number(Boolean(ws.boardReady)) +
                Number(Boolean(ws.scratchpadReady)) +
                Number(Boolean(ws.rulesReady)) +
                Number(Boolean(ws.profileFileReady));
              const wsTitle = ws.title || ws.cwd.split('/').filter(Boolean).pop() || ws.cwd;
              const isBusy = profileBusyCwd === ws.cwd;
              return (
                <div key={ws.cwd} className="ap-set-ws-row">
                  <div className="ap-set-ws-meta">
                    <div className="ap-set-ws-name">
                      <span
                        className={`ap-status-dot ${
                          ws.profileReady
                            ? 'ap-status-dot-ok'
                            : templateCount === 4
                              ? 'ap-status-dot-warn'
                              : 'ap-status-dot-muted'
                        }`}
                      />
                      <span>{wsTitle}</span>
                      <span className="ap-pill">模板 {templateCount}/4</span>
                      <span className={`ap-pill${ws.profileReady ? ' ap-pill-ok' : ws.pendingProfileProposal ? ' ap-pill-accent' : ''}`}>
                        {ws.profileReady ? '画像已填充' : ws.pendingProfileProposal ? '画像待审批' : '画像待填充'}
                      </span>
                    </div>
                    <span className="ap-set-ws-path" title={ws.cwd}>{ws.cwd}</span>
                  </div>

                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {(ws.profileReady || ws.profileFileReady) && openMemoryFile && (
                      <button
                        type="button"
                        className="ap-btn ap-btn-sm ap-btn-ghost"
                        onClick={() => openMemoryFile(ws.profileRelPath)}
                      >
                        <ExternalLinkIcon size={12} />
                        <span>查看</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="ap-btn ap-btn-sm"
                      disabled={isBusy || bootstrapBusy}
                      onClick={() => void handleRequestProfile(ws.cwd, wsTitle)}
                    >
                      {isBusy ? '派发中…' : ws.profileReady ? '刷新提案' : 'AI 生成画像'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {message && (
        <output role="status" className="ap-set-status-msg">
          {message}
        </output>
      )}
    </div>
  );
}
