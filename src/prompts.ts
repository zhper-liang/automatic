import { resolveEffectiveSkills } from './skills.ts';
import type {
  AutopilotSettings,
  CompiledMasterContext,
  InboxEvent,
  Task,
  TaskView,
  WorkspaceSummary,
} from './types.ts';

const MEMORY_SKILL_GUIDANCE = '跨区调度、超过 4 步的任务、排错、跨天续跑及上下文压缩前后，按 autopilot-memory 技能读取或更新对应记忆文件。';

export interface WorkspaceBoardDigest {
  path: string;
  title?: string;
  relPath: string;
  content: string;
}

export interface MasterContextInput {
  memoryBlock: string;
  bundledSkillsBlock?: string;
  openTasks: Array<TaskView | Task>;
  foldedLaterCount?: number;
  settings?: AutopilotSettings;
  workspaces?: WorkspaceSummary[];
  dispatchState?: string;
  workspaceBoards?: WorkspaceBoardDigest[];
  memoryIndexSummary?: string;
  pendingCandidatesCount?: number;
  nowIso?: string;
  triggerSignals?: string[];
}

export function formatTaskLine(task: TaskView | Task): string {
  const col = 'column' in task ? `${task.column}` : task.status;
  const parts = [`- [${col}] ${task.title} (id=${task.id}, session=${task.sessionId}, cwd=${task.cwd})`];
  if (task.priority) parts.push(`priority=${task.priority}`);
  if (task.model) {
    parts.push(
      `model=${task.model.provider}/${task.model.model}${task.model.reasoningEffort ? `(${task.model.reasoningEffort})` : ''}`,
    );
  }
  if (task.skills?.length) parts.push(`skills=${task.skills.join(',')}`);
  if (task.schedule) {
    const icon = task.schedule.mode === 'recurring' ? 'recurring' : 'once';
    const schedParts = [`schedule=${icon}`];
    if (task.schedule.summary) schedParts.push(task.schedule.summary);
    if (task.schedule.nextRunAt) schedParts.push(`next=${task.schedule.nextRunAt}`);
    if (task.schedule.paused) schedParts.push('paused');
    parts.push(schedParts.join(' '));
  }
  if (task.deadline) parts.push(`deadline=${task.deadline}`);
  if (task.nextNudgeAt) parts.push(`nextNudge=${task.nextNudgeAt}`);
  if (task.snoozedUntil) {
    parts.push(`snoozedUntil=${task.snoozedUntil}${task.snoozeAction === 'wake_worker' ? '(auto-wake)' : ''}`);
  }
  if (task.lastError) parts.push(`error=${task.lastError}`);
  if (task.options?.length) parts.push(`options=${task.options.join(' / ')}`);
  if (task.summary) parts.push(`summary: ${task.summary}`);
  return parts.join(' | ');
}

export function formatSettingsSummary(settings?: AutopilotSettings): string {
  if (!settings) return '';
  const parts: string[] = [];
  if (settings.workerDefaultModel) {
    parts.push(`子任务默认模型=${settings.workerDefaultModel.provider}/${settings.workerDefaultModel.model}`);
  }
  if (settings.autoSelectWorkspace !== false) {
    parts.push(
      `工作区选择=由总管自动匹配${settings.defaultCwd ? `（兜底=${settings.defaultCwd}）` : ''}`,
    );
  } else if (settings.defaultCwd) {
    parts.push(`默认工作区=${settings.defaultCwd}`);
  }
  const skills = resolveEffectiveSkills(settings);
  if (skills.length) parts.push(`常用技能=${skills.join(', ')}`);
  return parts.length ? `当前看板配置：${parts.join(' | ')}` : '';
}

export function formatWorkspaceLines(workspaces?: WorkspaceSummary[]): string {
  if (!workspaces?.length) return '（未检测到已注册工作区，必要时使用兜底目录或询问用户）';
  return workspaces
    .map((ws) => {
      const label = ws.title && ws.title !== ws.path ? `${ws.title} (${ws.path})` : ws.path;
      return ws.boardSummary ? `- ${label} — ${ws.boardSummary}` : `- ${label}`;
    })
    .join('\n');
}

/**
 * Compiles Master context into:
 * - Layer 1 (`staticPrefix`): strictly free of timestamps or dynamic runtime state (KV-Cache friendly; frozen between compactions)
 * - Layer 2 (`dynamicDashboard`): live timestamp, triggers, dispatch_state, workspaces/boards, pending candidates, and open tasks
 */
export function compileMasterContext(input: MasterContextInput): CompiledMasterContext {
  const staticPrefix = [
    '你是用户的自动挡总管助理（dsh-autopilot），与用户的「任务看板」共享同一份任务、工作区与配置状态。',
    '',
    '## 工作原则',
    input.bundledSkillsBlock?.includes('### 内置技能：autopilot-memory') ? MEMORY_SKILL_GUIDANCE : '',
    '1. 简单问题直接回答；需要持续跟进、查资料、写代码或独立上下文的事务，用 `autopilot_task_create` 拆成独立子会话执行。若用户只是随口提出粗略想法且尚缺关键要求，可先用 `startMode: "triage"` 放入「分诊 / 待完善」列，待补充明确后再启动。凡用户要求设置定时提醒、预约执行或周期自动化任务，**优先调用 `autopilot_task_create` 并传入 `schedule` 参数**直接创建绑定原生调度的看板任务，不要单独调用零散的 `schedule_create`（以便在看板中统一跟踪、编辑与验收）。',
    '2. 【默认工作区由你自动选择】当用户未显式指定目录时，请根据运行态面板中的「可用工作区清单」与任务语义自动选择最匹配的 `cwd` 传入 `autopilot_task_create`；若用户口头指定了模型（如 "deepseek-reasoner"）、目录、技能或优先级，则优先按用户要求覆盖。',
    '3. 用户随口补充既有事务时，对照最新任务列表，用 `autopilot_task_send` 路由到原任务子会话，不要重复新建任务。',
    '4. 保持总管上下文轻量：需要深挖某个任务或工作区细节时，按需调用 `autopilot_task_read` 或 `autopilot_workspace_list` 临时挂载（Focus Slot），处理完不必重复携带冗长日志。',
    '5. 子会话的结果与决策选项会直接上浮到看板卡片；收到 `[Autopilot Inbox]` 后台批次或巡检唤醒时，遵循 **Start Quiet** 原则——若当前无需打扰用户，直接输出 `NO_ACTION` 或仅静默更新状态，不重复催促无新进展的事。',
    '6. 【双轨记忆工具】查目录或历史背景调用 `autopilot_memory_find`（不传 query 看目录与章节，传 query 检索；需读全文直接用原生读文件工具读返回的 `absPath`）；跨区实时态势用 `autopilot_runtime_write` 覆写 `dispatch_state.md`；值得长期沉淀的偏好/规范调用 `autopilot_memory_propose`（附 `suggestedTarget` 与 `evidence`）放入候选区待用户审批（严禁直接写 `long_term/` 或假定已生效）。',
    '7. 【KV 静态前缀约定】本系统提示词在两次上下文压缩之间保持静态冻结以最大化 KV 缓存命中；实时面板、工作区动态与长期记忆更新会随消息尾部的 `[Autopilot Context]` 快照或增量送达。若本轮用户消息未附带 `[Autopilot Context]` 且你要查进度、派发/路由任务、选工作区或跨区协调，先调用 `autopilot_context_sync` 获取最新运行态面板；若感知刚经历上下文压缩，调用 `autopilot_context_sync(forceFull: true)` 恢复全量面板；简单通用问答直接回复即可。',
    '',
    '## 记忆上下文（软先验参考）',
    input.memoryBlock,
    ...(input.bundledSkillsBlock ? ['', '## 已启用内置技能', input.bundledSkillsBlock] : []),
  ]
    .filter(Boolean)
    .join('\n');

  const taskLines = input.openTasks.map(formatTaskLine);
  if (input.foldedLaterCount && input.foldedLaterCount > 0) {
    taskLines.push(`- （另有 ${input.foldedLaterCount} 项远期排期/挂起任务，详查请调用 autopilot_task_list）`);
  }
  const taskBlock = taskLines.length ? taskLines.join('\n') : '（当前没有未完成任务）';
  const settingsLine = formatSettingsSummary(input.settings);
  const metaLines: string[] = [];
  if (input.nowIso) metaLines.push(`当前时间：${input.nowIso}`);
  if (settingsLine) metaLines.push(settingsLine);
  if (input.pendingCandidatesCount && input.pendingCandidatesCount > 0) {
    metaLines.push(`记忆候选区待审：${input.pendingCandidatesCount} 条（合适时机可顺手提醒用户审阅）`);
  }
  if (input.memoryIndexSummary) {
    metaLines.push(input.memoryIndexSummary);
  }
  if (input.triggerSignals?.length) {
    metaLines.push(`确定性触发信号：${input.triggerSignals.join('；')}`);
  }

  const sections: string[] = [
    '## 运行态全局面板（Compiled Dashboard）',
    ...metaLines,
  ];
  if (input.dispatchState?.trim()) {
    sections.push('', '### 总管调度态 (runtime/orchestrator/dispatch_state.md)', input.dispatchState.trim());
  }
  sections.push('', '### 可用工作区清单（供自动选择 cwd）', formatWorkspaceLines(input.workspaces));
  if (input.workspaceBoards?.length) {
    sections.push('', '### 活跃工作区面板 (board.md)');
    for (const board of input.workspaceBoards) {
      const label = board.title && board.title !== board.path ? `${board.title} (${board.path})` : board.path;
      sections.push(`#### ${label} [${board.relPath}]`, board.content);
    }
  }
  sections.push('', '### 当前任务（与看板同步）', taskBlock);

  const dynamicDashboard = sections.join('\n').trim();

  return {
    staticPrefix,
    dynamicDashboard,
    fullPrompt: `${staticPrefix}\n\n${dynamicDashboard}`,
  };
}

/**
 * Concise, stateless system prompt section injected into the Master session.
 */
export function buildMasterPrompt(
  memoryBlock: string,
  openTasks: Array<TaskView | Task>,
  settings?: AutopilotSettings,
  extra?: Omit<MasterContextInput, 'memoryBlock' | 'openTasks' | 'settings'>,
): string {
  return compileMasterContext({
    memoryBlock,
    openTasks,
    settings,
    ...extra,
  }).fullPrompt;
}

/** Minimal prompt section injected into each isolated task worker session. */
export function buildWorkerPrompt(task: Task, memoryBlock: string, bundledSkillsBlock?: string): string {
  return [
    `你正在独立执行任务：「${task.title}」(task_id=${task.id}, cwd=${task.cwd})。`,
    task.description ? `任务背景说明：${task.description}` : '',
    task.deadline ? `截止时间：${task.deadline}` : '',
    task.schedule?.summary ? `关联调度：${task.schedule.mode === 'recurring' ? '重复' : '定时'} (${task.schedule.summary})` : '',
    task.skills?.length ? `优先参考技能：${task.skills.join(', ')}` : '',
    '请专注推进本任务，充分利用当前环境已安装的通用工具与 MCP。查记忆目录/历史事实调用 `autopilot_memory_find`（配合原生读文件工具按需读 `absPath`）；更新本区运行态面板或调研笔记调用 `autopilot_runtime_write`（如 `board.md` / `scratchpad.md` / `plans/<name>.md`，`board.md` 只写叙述节）；值得跨任务留存的经验调用 `autopilot_memory_propose`（带 `suggestedTarget` 与 `evidence`）提议进入候选区。',
    bundledSkillsBlock?.includes('### 内置技能：autopilot-memory') ? MEMORY_SKILL_GUIDANCE : '',
    '【重要】当你完成交付、遇到阻塞、或有 2～4 个明确方案需要用户拍板时，请调用 `autopilot_report`（填写 status、summary，必要时附带 ask、options 和 deliverables），系统会在看板卡片上自动渲染可点击按钮给用户。',
    '',
    '## 记忆上下文（软先验参考）',
    memoryBlock,
    ...(bundledSkillsBlock ? ['', '## 已启用内置技能', bundledSkillsBlock] : []),
  ]
    .filter(Boolean)
    .join('\n');
}

/** Formats a drained Event Inbox batch into a single clean message for Master. */
export function formatInboxBatch(batch: InboxEvent[], nowIso: string): string {
  const lines = batch.map((event, idx) => {
    const meta = [event.kind, event.taskId ? `task_id=${event.taskId}` : '', event.sessionId ? `session=${event.sessionId}` : '']
      .filter(Boolean)
      .join(', ');
    return `${idx + 1}. [${meta}] ${event.title}\n   ${event.body}`;
  });

  return [
    `[Autopilot Inbox @ ${nowIso}] 共收到 ${batch.length} 条后台事件：`,
    ...lines,
    '',
    '请按 Start Quiet 原则处理：可先让子会话做前置准备或更新任务状态；若判断当前无需打扰用户，请直接输出 `NO_ACTION`。',
  ].join('\n');
}

/** Lean stateless prompt injected into an ephemeral heartbeat/inbox triage session. */
export function buildTriagePrompt(proactivePolicy: string, dashboardBlock: string): string {
  return [
    '你是 dsh-autopilot 的一次性后台巡检分诊器（Ephemeral Triage），负责在唤醒常驻总管之前过滤无关噪声，保护总管 30 天长会话不被无意义事件污染。',
    '',
    '## 分诊原则（Start Quiet）',
    '1. 你只有只读查询工具（`autopilot_task_list` / `autopilot_workspace_list` / `autopilot_task_read` / `autopilot_memory_find`）和唯一裁决工具 `autopilot_triage_verdict`。',
    '2. 仔细核对收到的后台事件与下方运行态面板：如果事件无新进展、对应任务已解决、或当前无需打扰用户也不需总管跨区协调，必须调用 `autopilot_triage_verdict({ verdict: "NO_ACTION" })`（或直接输出 `NO_ACTION`），本会话随后即销毁，不会污染总管历史。',
    '3. 仅当确需总管采取行动（如临近 deadline 阻塞、需跨工作区决策、重要外部消息需拆派或提醒用户）时，调用 `autopilot_triage_verdict({ verdict: "ESCALATE", summary, suggestedAction, urgent })`，用 1–3 句精炼概括要点与建议动作，严禁原样堆砌冗长日志。',
    '',
    proactivePolicy ? `## 主动提醒策略 (proactive_policy.md)\n${proactivePolicy}` : '',
    '',
    dashboardBlock,
  ]
    .filter(Boolean)
    .join('\n');
}

/** Formats a triage escalation into a single concise message for Master. */
export function formatTriageEscalation(
  verdict: { summary?: string; suggestedAction?: string; urgent?: boolean },
  batch: InboxEvent[],
  nowIso: string,
): string {
  const tags = batch.map((e) => `[${e.kind}] ${e.title}`).slice(0, 5);
  const lines = [
    `[Autopilot Triage 升级${verdict.urgent ? ' · 紧急' : ''} @ ${nowIso}]（经巡检分诊筛选自 ${batch.length} 条后台事件）`,
    `事件来源：${tags.join('；')}${batch.length > 5 ? ` 等 ${batch.length} 条` : ''}`,
    `分诊结论：${verdict.summary?.trim() || '需要总管关注并评估下一步处理。'}`,
  ];
  if (verdict.suggestedAction?.trim()) {
    lines.push(`建议动作：${verdict.suggestedAction.trim()}`);
  }
  return lines.join('\n');
}

/** Prompt for a lightweight worker task that drafts an approved `long_term/workspaces/<ws>/profile.md` proposal. */
export function buildWorkspaceProfileProposalPrompt(wsPath: string, wsKey: string, title?: string): string {
  const label = title?.trim() ? `${title.trim()} (${wsPath})` : wsPath;
  const target = `long_term/workspaces/${wsKey}/profile.md`;
  return [
    `请为工作区「${label}」生成一份供总管助理长期参考的项目画像提案（严格 ≤ 300 tokens）。`,
    '',
    '执行步骤：',
    '1. 只读浏览本仓库已存在的概览文档（优先查看 `AGENTS.md`、`CLAUDE.md`、`README.md`、`docs/INDEX.md`、`docs/PRD.md`、`package.json` 等，不必通读全部源码）。',
    '2. 提炼一份高信噪比、无徽章/宣传废话的中文 Markdown 画像，包含以下 4 个紧凑小节：',
    '   - `## 项目定位`（1–2 句说清项目是什么、服务什么目标）',
    '   - `## 技术栈与核心目录`（列出关键目录与入口文件，3–6 条）',
    '   - `## 关键铁律与禁忌`（项目不可违背的工程规范或边界，2–5 条）',
    '   - `## 重要文档路径`（列出值得按需深读的仓库 `.md` 路径）',
    `3. 调用 \`autopilot_memory_propose\` 提交提案（传入 \`suggestedTarget: "${target}"\`、\`action: "new_file"\` 与 \`evidence\` 原文出处，供用户在记忆中心审阅入库；严禁直接修改 \`long_term/\` 目录文件）。`,
    '4. 完成后调用 `autopilot_report`（`status: "done"`），在 `summary` 中说明已提交项目画像提案待审阅。',
  ].join('\n');
}

/** Lean stateless prompt injected into an ephemeral DSH-native memory distillation session. */
export function buildDistillPrompt(existingMemorySummary: string): string {
  return [
    '你是 dsh-autopilot 的一次性旁路记忆提炼器（Ephemeral Memory Distiller），负责从近期对话记录中提炼真正值得长期沉淀的个人偏好、项目铁律与可复用知识。',
    '',
    '## 提炼规则（严格防污染）',
    '1. 你只有两个工具：只读检索 `autopilot_memory_find`（用于查重，避免重复提议已有记忆）和提案写入 `autopilot_memory_propose`（写入 `inbox/pending/` 待用户审批）。',
    '2. **严禁直接写 `long_term/`**；只提炼跨任务可复用的稳定偏好、工程铁律、架构决策或避坑结论。',
    '3. 忽略一次性闲聊、临时报错输出、阶段性待办进度（那些属于系统 A 运行态）以及下方已有记忆中已涵盖的内容。',
    '4. 每条值得沉淀的事实调用一次 `autopilot_memory_propose`，填齐 `suggestedTarget`、`suggestedSection`、`action`（更新旧节优先 `replace_section`）与 `evidence`（原文依据）。',
    '5. 如果本批对话没有值得长期沉淀的内容，不调用任何写入工具，直接输出 `NO_PROPOSALS`。',
    '',
    '## 当前已有长期记忆参考',
    existingMemorySummary,
  ].join('\n');
}
