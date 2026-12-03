# KV-Safe 上下文重构、巡检分诊与记忆技能设计规范（dsh-autopilot v0.5）

> **日期**：2026 年 12 月 4 日
> **定位**：承接 [MEMORY_CONTEXT.md](./MEMORY_CONTEXT.md)（v0.4 双轨记忆定稿），经架构评审修订后的最终落地规范。核心解决 4 个长期运行痛点：**前缀 KV-Cache 失效**、**心跳/事件噪声塞满 30 天主会话**、**主管懂项目且保持单一真相源**、以及**精简工具集 + 含压缩规则的记忆技能**。
> **状态**：Phase 0 – Phase 4 已全量实装并通过验收（`npm run build:client && npm run typecheck && npm test`）

---

## 1. 现状诊断与评审拍板的核心决策

对照当前 v0.4 代码（[src/router.ts](../src/router.ts)、[src/prompts.ts](../src/prompts.ts)、[src/tools.ts](../src/tools.ts)、[src/dual-memory.ts](../src/dual-memory.ts)），暴露出两个会直接吞掉 KV 收益与 30 天稳定性的硬伤，以及若干过度设计风险：

1. **硬伤一 · 任何文件变更塞进 `systemPrompt` 都会打穿整段历史 KV**：
   - 当前 [prompts.ts](../src/prompts.ts#L104) 把毫秒级 `nowIso` 和高频变动的 `dynamicDashboard` 放进 `systemPrompt.section`；
   - 即使只把 `README.md` / `docs/INDEX.md` / `long_term/global/*.md` 放在 `systemPrompt` 末尾，由于前缀缓存严格按字节匹配，**`systemPrompt` 只要变 1 字节，后面整段几万 tokens 的历史对话缓存仍会 100% 失效**（而且 [CONVENTIONS.md](./CONVENTIONS.md#L106) 要求每次改动都更新 `docs/INDEX.md`，Worker 会频繁改动它）。
2. **硬伤二 · 心跳与事件唤醒会用 `NO_ACTION` 噪声撑爆 30 天主会话**：
   - 主会话极少重开，如果每次心跳/Inbox 唤醒都直接进入 `autopilot-master`，一个月下来几百轮“事件批次 + `NO_ACTION`”会反复触发上下文压缩（每次压缩 = 一次全量 KV 失效），并严重稀释真实用户对话。
3. **其余收敛点**：
   - **压缩基线错位**：原生压缩可能已将早期全量快照摘要掉，若后续仍发 Delta 会成无源之水；
   - **项目画像质量**：拼装时现场抓 `README.md` 首段容易抓到徽章/安装命令且每轮读业务仓库；
   - **双份真相源**：`board.md` 的 YAML 机械字段与 `tasks.json` 重复，人工/Agent 维护迟早漂移；
   - **工具冗余与安全边界诚实性**：DSH 已有原生读文件/grep 工具，无需重复造轮子；且原生写文件工具存在时，`long_term/` 的真正防线是宿主 Git 审计与变更告警，而非工具单点拒绝。

### 最终拍板的 7 条架构决策

| 议题 | 最终决策 | 理由 |
| :--- | :--- | :--- |
| **Phase 0 先测量** | **先埋点实测 KV 命中率 + `text()` 求值时机，再改上下文** | 用真实 `prompt_cache_hit_tokens` / `miss` 与前缀变更率数据验证，消除对 DSH 内部求值频率的猜测 |
| **`systemPrompt` 冻结策略** | **两次压缩/重开之间字节级 100% 冻结**；仅放不变的核心身份、原则与工具纪律 | 所有基于文件的内容（global 记忆、项目 `profile.md`、动态面板）在活跃期间一律走尾部快照/diff；仅在发生压缩或会话重开（缓存本就会失效）时将最新文件重建进 `systemPrompt` |
| **心跳 / Inbox 巡检分诊** | **独立便宜模型的一次性巡检会话（Ephemeral Triage）** | 判定 `NO_ACTION` 直接丢弃、**零污染主管历史**；仅确需行动时转交一条精炼结论给主管 |
| **全量快照刷新与压缩对齐** | **「真实用户轮数 + 时间」双阈值 + 压缩检测强制全量** | 默认每 `10` 个真实用户轮或间隔 `90` 分钟刷一次全量；检测到压缩事件/事件数骤减时强制重置基线发全量 |
| **主管“懂项目”的画像来源** | **每项目一份经审批的 `long_term/workspaces/<ws>/profile.md`（≤300 tokens）** | 工作区首次接入由 Worker 读仓库文档产出提案卡片，用户审批入库并走 Git 审计；高质量、极低频变动 |
| **`board.md` 单一真相源** | **机械字段由 `tasks.json` 自动生成，Agent 只写叙述节** | 消除 `status / priority / active_sessions` 与 `tasks.json` 漂移；宽松预算放宽至 `500–800 tokens/区` |
| **工具极简 + 原生压缩 + Skill** | **收敛为 4 个工具 + 保留 Worker/压缩原版 + `autopilot-memory` Skill** | 读仓库/全文复用 DSH 原生读文件与 grep；Skill 补齐操作纪律与压缩前后/文件自瘦身规则 |

---

## 2. Phase 0：可观测性基线（先测量，再优化）

在改动任何提示词结构前，先落地 [src/telemetry.ts](../src/telemetry.ts) 建立真实指标基线：

1. **观测 `systemPrompt.section` `text()` 的真实求值 cadence**：
   - 记录每次 `text()` 调用的时间、所属运行轮次（`runId`）、单次 `running` 周期内被调用的次数（`maxEvalsPerRun` — 若 `> 1` 即实证 DSH 每步 tool call 都重算 `systemPrompt`，若 `=== 1` 则每轮只算一次）；
   - 记录 `promptHash` 字节级变化率（`promptMutationCount / promptEvalCount`），并拆分归因：`staticPrefixChanged` vs `dynamicDashboardChanged`。
2. **提取真实 LLM Provider 缓存命中率**：
   - 兼容解析 `agent.session.snapshotEvents()` 中的多厂商 usage 字段：DeepSeek（`prompt_cache_hit_tokens` / `prompt_cache_miss_tokens`）、OpenAI（`prompt_tokens_details.cached_tokens`）、Anthropic（`cache_read_input_tokens` / `cache_creation_input_tokens`）与 camelCase 变体；
   - 同时记录观测到的事件类型清单（`observedEventTypes`）、`assistant/message` 顶层键名与递归发现的 `observedUsageKeys`（不含消息正文），用于真机核验 DSH 的 usage 字段与压缩事件名；
   - 将摘要快照持久化至 `runtime/orchestrator/kv_telemetry.json`，通过 `GET /api/autopilot/telemetry`、`/api/autopilot/snapshot` 与工作台顶栏轻量指标展示。

> **Phase 0 真机实测结论（2026-12-03）**：冻结改造前，真机 6 轮运行即测得 `maxEvalsPerRun: 5`、`promptMutations: 13 / 14`（`staticMutations: 0`、`dynamicMutations: 13`）、`totalInputTokens: 782,485`，直接实证 **DSH 在单次 Run 的每步 tool call 都会重新求值 `systemPrompt.section.text()`**，验证了 Phase 1 压缩间 100% 字节级冻结前缀的决定性收益。

---

## 3. KV-Safe 上下文冻结与尾部同步规范（Phase 1）

### 3.1 `systemPrompt` 在两次压缩之间字节级冻结

```mermaid
flowchart LR
  subgraph Prefix["前缀缓存命中区 (两次压缩之间字节级 100% 不变 · 目标 ~95% 命中)"]
    S["System Prompt: 仅不变核心 (身份/原则/工具纪律)<br/>+ 上次压缩/启动基线冻结的 global/*.md 与项目 profile.md"]
    T["Tools Schema (固定顺序)"]
    H["历史对话 Turn 1 .. N-1 (Append-Only 永不回改)"]
    S --> T --> H
  end
  subgraph Tail["本轮尾部增量区 (Append-Only 追加)"]
    F["文件变更 Diff (global/*.md 或 profile.md 变更时追加)"]
    D["Layer 2 运行态面板 (Full Snapshot / Hash Delta / 0 字节跳过)"]
    U["用户消息 或 巡检分诊升级结论"]
    R["按需 Tool 返回 (context_sync / memory_find / 原生读文件)"]
    F --> D --> U --> R
  end
  Prefix --> Tail
```

- **正常对话期间（两次压缩/重开之间）**：
  - `systemPrompt.section` 返回**冻结好的基线字符串（Frozen Baseline）**，即使期间用户编辑了 `long_term/global/*.md` 或批准了某项目 `profile.md`，也**绝不中途改写 `systemPrompt`**（避免打穿前面几万 tokens 历史缓存）；
  - 检测到任何常驻文件（`long_term/global/*.md`、项目 `profile.md` / `rules.md`）的 `FileMemoCache` hash 变化时，改为在下一条尾部增量区追加一条极简 **`[Memory File Diff]`**（如 `long_term/global/user_profile.md 已更新：<新增/变更内容>`），既做到**下一轮立刻生效**，又保持 **0 前缀失效**。
- **发生原生压缩或主会话重开/冷启动时**：
  - 压缩本身会改写历史，前序 KV 本就会重建；此时同步**解冻并重编一次 `systemPrompt` 基线**，将最新 `global/*.md` 与项目 `profile.md` 纳入冻结前缀，清空已消化 diff，并标记下一次 Layer 2 强制发 Full Snapshot。

### 3.2 Layer 2 尾部注入：双阈值全量 + 压缩重基线 + Hash Delta

后端维护 `MasterContextDigestState`（按块保存 SHA-256 指纹、`lastFullSnapshotAtMs`、`userTurnsSinceFullSnapshot` 与 `lastKnownEventCount`）：

| 触发条件 | 动作 | 说明 |
| :--- | :--- | :--- |
| 1. **冷启动 / 首次唤醒**（无内存态基线） | **Full Snapshot** | 完整输出 Layer 2 + 记忆索引概览 |
| 2. **检测到压缩**（事件数骤减或捕获 compaction 事件） | **重编 `systemPrompt` + Full Snapshot** | 防止早期快照被压缩摘要掉后 Delta 失去参照 |
| 3. **真实用户轮数命中**：`userTurnsSinceFullSnapshot >= 10` | **Full Snapshot** | **仅统计真实用户轮**，不统计系统/工具内部步 |
| 4. **时间命中**：`nowMs - lastFullSnapshotAtMs >= 90 分钟` | **Full Snapshot** | 适配主会话常年不重开、跨时段/隔夜醒来场景 |
| 5. **未达阈值，且任一区块 Hash 变化** | **Delta 差量注入** | 仅输出变化的文件 diff / 看板变化 / 任务增删改（~30–120 tokens） |
| 6. **未达阈值，且全部 Hash 未变** | **0 字节跳过** | 不追加面板文本，完全零扰动 |

- **放宽后的 Layer 2 预算**（前缀命中稳在 ~90–95% 后，不再过度掐精度）：
  - `runtime/orchestrator/dispatch_state.md`：**`800–1,200 tokens`**；
  - 活跃工作区 `board.md`（机械头由 `tasks.json` 生成 + Agent 叙述节）：每活跃区 **`500–800 tokens`**；
  - 活跃任务：完整展开 `running / needs_you / triage` 及 48h 内到期项，远期 `later/paused` 折为计数；
  - 记忆索引概览：固定 2 行（`long_term` 篇数、`runtime` 篇数、待审提案数）。
- **双通道覆盖**：插件投递路径（`/api/autopilot/master/message`、分诊升级消息）自动前置 Snapshot/Delta；DSH 原生侧栏直聊时，主管按原则调用 `autopilot_context_sync(sinceHash?, forceFull?)` 拉取最新面板，结果落在消息尾部，依然 100% 保护前缀 KV。

---

## 4. 巡检分诊独立会话 & 单一真相源（Phase 2 & Phase 3）

### 4.1 一次性巡检分诊会话（Phase 2 · 保障 30 天主会话零噪声）

将 [src/heartbeat.ts](../src/heartbeat.ts) 与 `EventInbox` 唤醒链路升级为**三级漏斗**：

```mermaid
flowchart LR
  S1["第一级 · 确定性守门员脚本 (0 Token)<br/>检查 snooze / nextNudgeAt / deadline / 忙碌保护 / quietHours"]
  S2["第二级 · 一次性巡检分诊会话 (便宜模型 · Ephemeral)<br/>注入精简面板 + 本批 Inbox 事件<br/>执行完即销毁/不留历史"]
  S3["第三级 · 常驻主管会话 (autopilot-master)<br/>仅接收确需统筹/打扰用户的精炼升级摘要"]
  S1 -->|"有到期/外部事件"| S2
  S2 -->|"NO_ACTION (90% 场景)"| Drop["直接丢弃 · 0 污染主管历史"]
  S2 -->|"需跨区协调/派单/提醒用户"| S3
```

- **配置项**：在 `AutopilotSettings` / `AutopilotConfig` 新增可选 `triageModel?: ModelSelectionSpec`（如 `deepseek-chat` 或其他低成本快速模型；未配置时回落为 `workerDefaultModel` 或默认模型）。
- **隔离机制**：分诊使用独立临时会话（或单次用后即清的 `autopilot-triage` 槽位，不进用户工作区列表、不进侧栏、不参与长期蒸馏），仅授予只读查询工具（`autopilot_task_list` / `autopilot_workspace_list` / `autopilot_memory_find`）与 `autopilot_triage_verdict`（输出 `NO_ACTION` 或 `ESCALATE(summary, suggestedAction)`）。
- **收益**：30 天内上百次例行巡检中 80–90% 的 `NO_ACTION` 完全在便宜模型一次性消耗掉，**`autopilot-master` 历史始终只保留高价值用户对话与真正需要协调的升级事项**，大幅拉长压缩间隔、成倍放大主会话 KV 命中周期。

### 4.2 项目画像 `profile.md` 与 `board.md` 单一真相源（Phase 3）

1. **项目画像改为经审批的 `long_term/workspaces/<ws_id>/profile.md`（≤ 300 tokens）**：
   - 不在拼提示词时现场正则抓业务仓库 `README.md`（避免抓到徽章/安装噪声与频繁 I/O）；
   - 当新工作区首次接入（或用户手动点「生成/刷新项目画像」）时，派发一次轻量 Worker 读取该仓库的 `AGENTS.md` / `README.md` / `docs/INDEX.md` / `docs/PRD.md`，提炼一份 ≤ 300 tokens 的结构化定位（项目目标、技术栈、核心目录、关键铁律），通过 **`autopilot_memory_propose`** 写入 `inbox/pending/`；
   - 用户审批后落盘 `long_term/workspaces/<ws_id>/profile.md`（纳入 `long_term/` Git 审计），成为主管“懂项目”的高信噪比稳定资产。
2. **`board.md` 消除双份真相源**：
   - 机械元数据（`workspace_id`、`active_sessions`、各列任务数、`running` 实时状态、最近 `next_check_at`）**完全由 `tasks.json` + 实时运行态自动投影生成**，不要求 Agent 手工同步；
   - Agent 仅维护 `board.md` 的叙述区块（`## 当前目标`、`## 下一步`、`## 阻塞与约束`），既减轻心智负担，又根治与看板状态漂移。
3. **`long_term/` 真正防线在宿主侧审计**：
   - 诚实面对 DSH 具备原生文件写工具的事实：`autopilot_runtime_write` 拒绝写 `long_term/` 只是礼貌护栏（软约束），真正的安全防线由宿主侧兜底——在 `DualMemoryStore` 定期/查询时执行 `git status --porcelain` 检查 `long_term/` 是否存在**未经审批流 commit 的工作区脏改动**，一旦发现立刻在记忆中心标出告警与一键 `git diff` / `git checkout` 回滚。

---

## 5. 精简 4 工具契约与记忆技能规范（Phase 4）

### 5.1 收敛为 4 个记忆/同步工具（复用 DSH 原生读文件与 grep）

不重复造 `autopilot_memory_read` 轮子——DSH 原生读文件与 grep 工具已足够强大，插件只提供「告诉模型去哪找（带绝对路径与章节目录）」「安全写运行态」「走审批提案」与「增量同步面板」：

| 工具名 | 角色 | 核心参数 | 职责 |
| :--- | :---: | :--- | :--- |
| **`autopilot_context_sync`** | Master | `sinceHash?: string`, `forceFull?: boolean` | 同步 Layer 2 运行态面板与文件 diff（支撑原生侧栏直聊与压缩后恢复），返回值落在消息尾部不破 KV |
| **`autopilot_memory_find`** | Master / Worker | `query?: string`, `track?: 'long_term' \| 'runtime' \| 'all'`, `workspaceId?: string`, `updatedWithinDays?: number`, `limit?: number` | **索引 + 检索二合一**：不传 `query` 时返回 `.md` 目录索引（含 `relPath`, `absPath`, `title`, `headings[]`, `summary`, `lineCount`, `updatedAt`）；传入 `query` 时在指定范围检索并返回命中章节与片段。需要读全文时直接用 DSH 原生读文件工具读返回的 `absPath` |
| **`autopilot_runtime_write`** | Master / Worker | `path: string`, `content: string`, `mode?: 'overwrite' \| 'append' \| 'replace_section'`, `section?: string` | 受控写系统 A（带 `withFileLock` + 原子写；自动保留/注入 `board.md` 机械头；拒绝指向 `long_term/`） |
| **`autopilot_memory_propose`** | Master / Worker | `content`, `suggestedTarget?`, `suggestedSection?`, `action?: 'append' \| 'replace_section' \| 'new_file'`, `evidence?`, `suggestedLayer?`, `projectCwd?`, `reason?` | 透出完整结构化提案卡片参数进入 `inbox/pending/`（向后兼容 `suggestedLayer` / `projectCwd` / `reason` 等旧参数；冗余旧工具 `autopilot_memory_search` 与 `autopilot_memory_save` 已移除以保持 4 工具收敛） |

> **30 天检索策略**：150 篇 `.md` 以内，靠 `autopilot_memory_find`（目录 + `headings` TOC + 关键词）配合 DSH 原生 grep / 读文件已足够精准；待真正积累超 150 篇且出现跨同义词漏召回时，再按 [MEMORY_CONTEXT.md §8.4](./MEMORY_CONTEXT.md#L233-L234) 挂载可重建的 SQLite FTS5 / 混合索引，工具签名保持不变。

### 5.2 完整记忆使用技能包（`skills/autopilot-memory/`）

Worker 侧与原生压缩机制**保持原版不变**，由 `skills/autopilot-memory/` 教 Agent 用好记忆系统并配合原生压缩：

```text
skills/autopilot-memory/
├── SKILL.md                  # 精简主指令（< 200 行）：触发门槛、双轨分流表、5 条操作纪律、压缩与瘦身规则
├── templates/
│   ├── dispatch_state.md     # 主管跨区调度态模板（适配 5 问自检与 ~1,000 tokens 预算）
│   ├── board.md              # 工作区叙述区块模板（目标 / 下一步 / 阻塞）
│   ├── profile.md            # 项目画像提案模板（≤300 tokens）
│   └── scratchpad.md         # 调研笔记与 3-Strike 错误记录表模板
└── examples.md               # 索引检索、高质量提案、压缩前落盘与自瘦身正反例
```

Skill 内置核心纪律（吸收自 [`planning-with-files-zh`](https://github.com/OthmanAdi/planning-with-files/tree/HEAD/skills/i18n/planning-with-files-zh) 并适配双轨架构）：
1. **明确禁用反模式**：严禁在业务项目根目录平铺 `task_plan.md / findings.md / progress.md`；严禁绕过提案直接修改 `long_term/` 或假定提案已生效。
2. **恢复优先 + 索引先行**：复杂/跨天事务开工前，先 `autopilot_context_sync`（主管）或 `autopilot_memory_find`（不传 `query` 看目录与章节，传 `query` 搜关键词），再按返回的 `absPath` 用原生读文件工具按需读取目标章节。
3. **2-Action 落盘 & Read Before Decide & Update After Act**：高信息量探索每 2 步落关键发现进 `scratchpad.md`；重大决策前重读本区 `rules.md` / `profile.md` / `board.md`；阶段结束即更新 `board.md` / `dispatch_state.md` 并调 `autopilot_report`。
4. **3-Strike 错误协议 → 长期记忆闭环**：同报错最多换 3 种思路并记入 `scratchpad.md`，超 3 次升级报给用户；解决具跨会话复用价值的坑后，立刻调用 `autopilot_memory_propose`（带 `suggestedTarget` + `evidence`）回流 `long_term/`。
5. **5 问重启自检**：落盘必须能单靠磁盘文件回答「在哪 / 去哪 / 目标 / 学到什么 / 做了什么」。
6. **原生压缩前后与自瘦身规则**：
   - **压缩前落盘（Pre-Compaction Flush）**：长对话自然断点/阶段收尾/切主题/长空闲前，先把未闭环态势刷新到 `dispatch_state.md`（主管）或 `board.md` + `scratchpad.md`（Worker），扫描可沉淀事实做 `propose`，然后放心交给 DSH 原生压缩；
   - **压缩后恢复（Post-Compaction Recovery）**：发现早期细节已被压缩时禁止脑补，立刻调 `autopilot_context_sync(forceFull: true)` 或 `autopilot_memory_find` + 原生读文件重建 5 问现场；
   - **系统 A 滚动自压缩（防 30 天膨胀）**：`dispatch_state.md` 与 `board.md` 始终用当前态覆写（移出已完结项，有价值的先 `propose`），`scratchpad.md` 按任务分节并在完结后清理过时草稿，`long_term/` 提案优先用 `replace_section` 合并旧节而非无限 `append`。

### 5.3 开箱可用增强：默认勾选内置技能、4 角色模型与零 API Key 提炼

Phase 4 实装后补齐了 4 项面向日常使用的闭环能力：
1. **随包内置技能默认勾选与直注（[src/skills.ts](../src/skills.ts)）**：`DEFAULT_SETTINGS.enabledSkills` 默认为 `['autopilot-memory']`；`/api/autopilot/catalog` 自动将随包 `skills/autopilot-memory/SKILL.md` 合入技能清单首位，并在总管冻结前缀与 Worker 提示词中直接注入启用技能的正文（无需用户手工向 DSH 全局 skills 目录建软链即可开箱跑通，用户仍可在前端默认配置中显式取消勾选）。
2. **4 角色模型自由配置**：前端看板默认配置抽屉与记忆中心顶栏均支持直接选择并保存 **总管（`masterModel`）、子任务（`workerDefaultModel`）、巡检分诊（`triageModel`）、记忆（`memoryModel`）** 四个模型，其中 `memoryModel` 同时驱动工作区 `profile.md` 生成与旁路记忆提炼。
3. **DSH 原生零 API Key 提炼（`autopilot-distill-*`）**：当未配置外部 OpenAI 兼容 `memoryDistiller` HTTP 端点时，点击记忆中心「立即提炼」（`POST /api/autopilot/memory/distill`）会自动启动绑定 `settings.memoryModel` 的一次性隔离会话，仅授予 `autopilot_memory_find` 与 `autopilot_memory_propose` 两个工具，将近期会话摘要为 `inbox/pending/` 提案卡片后自动清理会话（在侧栏、原生待审卡片与二次蒸馏中完全隐藏）。
4. **双轨审批与 Git 审计语义明确化**：记忆中心横幅明确区分 **系统 A（`runtime/` · Agent 按文件直写、0 审批）** 与 **系统 B（`long_term/` · 仅此处需用户审批）**；且 `long_term/` 下磁盘文件一旦落盘即经 `FileMemoCache` 立即生效，Git commit（及脏改动告警的「确认提交 / 丢弃回滚」）提供的是版本审计追溯与一键撤回保护。

---

## 6. 修订后的分阶段实施计划

| 阶段 | 核心交付 | 验收目标 |
| :--- | :--- | :--- |
| **Phase 0：可观测性基线** | [src/telemetry.ts](../src/telemetry.ts) + `GET /api/autopilot/telemetry` + 工作台/记忆中心轻量 KV 指标 | 实测 `systemPrompt.section` `text()` 单轮求值次数、字节变更率、Provider `prompt_cache_hit_tokens` 命中率与 DSH 真实事件键名 |
| **Phase 1：KV-Safe 冻结 + 尾部同步** | `systemPrompt` 压缩间字节级冻结；文件变更转尾部 `[Memory File Diff]`；Layer 2 双阈值（10 真实用户轮 / 90 分钟）+ 压缩检测重基线 + Hash Delta；`autopilot_context_sync` | 单测验证连续多轮/文件改动期间 `systemPrompt` 0 变更、压缩时自动重编；实机 KV 命中率对比 Phase 0 基线跃升至 ~90%+ |
| **Phase 2：一次性巡检分诊会话** | 心跳与 Inbox 接入便宜模型一次性 `triage` 会话；`NO_ACTION` 丢弃不入主管历史；可配置 `triageModel` | 单测验证 `NO_ACTION` 零写入 `autopilot-master`、需行动时仅送 1 条精炼升级摘要 |
| **Phase 3：项目 `profile.md` + 单一真相源 + 审计** | 工作区 `profile.md` 提案生成流程；`board.md` 机械头由 `tasks.json` 投影生成；`long_term/` 未经审批 `git status` 脏改动告警 | 单测验证 `board.md` 零漂移、`long_term/` 外部/绕过改动可检测告警 |
| **Phase 4：4 工具收敛 + `autopilot-memory` Skill** | 落地 `autopilot_memory_find`、`autopilot_runtime_write`、增强 `autopilot_memory_propose`；编写完整 `skills/autopilot-memory/`；同步更新文档与 `INDEX.md` | 全量 `npm run typecheck && npm test && npm run build:client` 通过 |
