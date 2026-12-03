# 产品需求文档（PRD）— dsh-autopilot

> **版本**：v0.5（已全量落地 · 适配 DSH `0.2.2-rc.5`）
> **一句话定位**：**给 DeepSeek Harness (DSH) 装上“自动挡”的双端个人助理插件——1 个 KV-Safe 长期在线总管统筹多工作区协作、三级漏斗低噪巡检分诊、融合自动化的 Hermes 对齐 5 列任务看板、以及带内置记忆技能与 Git 审计的双轨文件记忆系统。**

---

## 1. 背景与核心设计定位

目前 Agent Harness（如 DSH）已具备完善的单会话执行能力（代码读写、终端、Web 搜索、MCP / Skills 热插拔、文件与图片渲染），但在日常个人多任务长期推进中仍面临 **5 个核心痛点**：

1. **多工作区并行心智负担高**：同时推进开发、科研与生活事务时，用户需要自己挑选工作目录、拆开会话、跟踪状态，缺少一个懂各项目定位并能自动选区的总管。
2. **被动问答 vs 刷屏骚扰与主会话污染的两难**：普通聊天 AI 不问不动；粗暴定时器会狂烧 Token，且如果每次心跳/事件都直接塞入常驻总管会话，30 天下来几百轮 `NO_ACTION` 会把主会话历史塞满并反复触发压缩。需要 **三级漏斗唤醒机制**（确定性 0-Token 守门员 → 便宜模型一次性分诊丢弃 `NO_ACTION` → 仅确需协调时升级给总管）。
3. **长会话 KV-Cache 失效与上下文漂移**：如果把时间戳或高频面板塞进 `systemPrompt`，DSH 每步工具调用重算 `systemPrompt` 会击穿整段历史 KV 缓存；同时若 `board.md` 的机械状态字段靠 Agent 手工维护，很快会与 `tasks.json` 漂移。
4. **记忆工具冗余与权限不清**：重复造读文件/搜索工具会浪费工具槽位，且用户容易混淆“运行态文件（系统 A，0 审批）”与“长期记忆（系统 B，审批 + Git 审计回滚）”的权限边界。
5. **入口割裂与闭门造轮子**：坚持对齐业界成熟实现（`yetone/magpie` 记忆管理与 `nousresearch/hermes-agent` 看板），消除独立定时任务页，让定时、分诊、执行与记忆在同一工作台顺畅闭环。

### 当前智能体团队协作形态（Hub-and-Spoke 三层拓扑 + 一次性辅助会话）

`dsh-autopilot` 坚持 **「轻总管 + 强看板 + 独立 Worker + 一次性分诊/提炼会话」** 的架构：

```text
1 个全局总管 (autopilot-master · 压缩间冻结前缀 · 长期零噪声)
  ├── 一次性巡检分诊 (autopilot-triage-* · 便宜模型 · NO_ACTION 即弃)
  ├── 一次性零 Key 提炼 (autopilot-distill-* · memoryModel · 仅出提案卡片)
  └── 多个按领域/项目物理隔离的工作区 (Workspaces · 含经审批的 profile.md)
        └── 每个工作区内多个独立会话 (autopilot-task-<id> Workers)
```

- **默认「看板直通」省 Token**：Worker 调用 `autopilot_report` 或空闲/报错后，直接把任务卡片推入看板「需要你处理 / 受阻」，用户点按钮拍板或补一句直接发回 Worker，默认不唤醒总管（`wakeMasterOnWorkerDone: false`）。
- **总管聚焦高价值协调**：仅当用户直接与总管对话、或便宜模型分诊判定确需升级（`ESCALATE`）时，总管才醒来读取尾部增量面板统筹桥接。

---

## 2. 理论基石与明确不做的事（Non-Goals）

延续 Anthropic《Building Always-On Agents》五原语（**Event Inbox / Timers / Memory / Permissions / Outbox**）并叠加双轨文件记忆与 v0.5 KV-Safe 工程原则。以下边界**明确不做**：

- **不重写聊天主界面与工具白名单**：100% 复用 DSH 原生会话界面、图片/附件/Markdown 渲染、权限审批（`pendingInteraction`）、原生读文件/grep 与所有已安装的 MCP Servers / Skills，绝不锁死 Worker 工具集合。
- **不另起第二套周期调度引擎**：周期性自动化任务直接融合对接 DSH 原生 `dsh-schedule`，移除独立定时任务页。
- **不做黑盒纯向量库或自造压缩算法**：坚持人类可读可改的纯文本 Markdown / JSONL（File-First），保留 DSH 原生压缩机制并通过 `autopilot-memory` 技能与压缩事件检测配合好压缩前后落盘与恢复。
- **不闭门造车重复造轮子**：记忆管理模块对齐 [`yetone/magpie`](https://github.com/yetone/magpie)，任务看板对齐 [`nousresearch/hermes-agent`](https://github.com/nousresearch/hermes-agent) `plugins/kanban/`，记忆技能纪律吸收 [`planning-with-files-zh`](https://github.com/OthmanAdi/planning-with-files/tree/HEAD/skills/i18n/planning-with-files-zh) 并适配双轨隔离。

---

## 3. 核心产品规格（v0.4 底座 + v0.5 长期运行升级）

### 3.1 左侧栏双入口 + 隐身总管工作区
- 侧栏最前两栏为 **「总管助理」**（`order: -101`，直达 `autopilot-master` 原生对话）与 **「看板」**（`order: -100`，带待处理红点角标，打开看板与记忆中心工作台）。
- 总管绑定专属 `~/.dsh/autopilot` 目录，自动过滤出用户工作区列表；总管与内部临时会话（`autopilot-triage-*` / `autopilot-distill-*`）均在侧栏会话列表中自动隐藏。
- 工作台顶栏提供 **任务看板 / 记忆中心** 分段切换与实时 **KV 遥测徽标**；看板顶部内嵌总管速派框与默认配置折叠面板。

### 3.2 默认工作区由主管自动选择 + 项目画像 `profile.md`
- 后端向总管注入可用工作区清单、各区 `board.md` 摘要与经用户审批的 **`long_term/workspaces/<ws>/profile.md`**（≤300 tokens 项目定位/技术栈/目录/铁律），让总管真正“懂项目”并自动选择最匹配 `cwd` 派单。
- 新工作区可在记忆中心一键点击「生成/刷新项目画像」，由轻量 Worker 读取仓库文档后提交提案卡片，经用户审批入库。

### 3.3 融合自动化 + Hermes 对齐 5 列看板
- **5 列空列自动折叠**：`分诊 / 待完善 → 已排期 / 挂起 → 运行中 → 需要你处理 / 受阻 → 完成`。
- **新建任务融合时间绑定**：统一支持「先放分诊 / 立即运行 / 到期执行（静默浮回看板或到点拉起子会话）/ 重复周期执行（直连 `dsh-schedule`）」；重复待办点「本次已阅」自动回落排期等待下一轮。
- **Hermes 对齐交互**：`BoardSwitcher` 工作区切换、实时筛选、手动 `Nudge` 与右侧滑出 **Side Drawer 详情抽屉**（0-Token 行内编辑、Markdown 描述、分诊一键细化/拆解、查看尾流与调度控制）。

### 3.4 双轨文件记忆系统 + 权限边界清晰化 + 零 API Key 提炼
- **系统 A（`runtime/` · 0 审批）**：Agent 推进任务时自动读写 `dispatch_state.md`、`board.md`、`scratchpad.md`、`plans/*.md`、`notes/*.md`，无需人工审批；`board.md` 机械头由 `tasks.json` 自动投影，零漂移。
- **系统 B（`long_term/` · 人工审批 + Git 审计回滚）**：长期规则、偏好、项目画像与知识沉淀须经 `inbox/pending/` 提案审批或人工编辑入库；磁盘文件落盘即生效，Git commit 提供审计历史与一键回滚，且宿主侧 `git status` 自动检测未审批的脏改动并在记忆中心告警。
- **用户自选记忆模型 + 零 API Key 提炼**：在看板默认配置与记忆中心顶部均可直接选择 **记忆模型（`memoryModel`）** 与 **巡检分诊模型（`triageModel`）**；未配置外部 OpenAI 兼容提炼端点时，点击「立即提炼」自动使用 `memoryModel` 运行一次性隔离提炼会话生成提案卡片。

### 3.5 心跳守门员与三级分诊漏斗
- 修复免打扰分级（0-Token 看板推迟唤醒不受 `quietHours` 阻塞）、忙碌保护（运行中不误打断）、启动 5 秒补偿与一次性 `nextNudgeAt` / `deadline` 冷却解耦。
- 在守门员与总管之间增加 **便宜模型一次性分诊会话（`triageEnabled` 默认开启）**：常规 `NO_ACTION` 静默丢弃、零污染总管历史，仅确需行动时向总管转交 1 条精炼升级摘要。

### 3.6 KV-Safe 上下文冻结、可观测性、4 工具收敛与内置默认技能（v0.5 新增）
- **KV 遥测基线**：持续追踪 `systemPrompt` 单轮求值次数、前缀字节变更率（区分 `static` / `dynamic`）与多厂商 Provider `prompt_cache_hit_tokens` 命中率，持久化至 `runtime/orchestrator/kv_telemetry.json` 并显示在工作台顶栏。
- **压缩间前缀冻结 + 尾部同步**：总管 `systemPrompt` 在两次压缩/重开之间 100% 字节级冻结；中场文件改动与 Layer 2 面板一律走尾部增量（双阈值 `10` 真实用户轮 / `90` 分钟 + 压缩检测重基线 + Hash Delta + 0 字节跳过），原生侧栏直聊可通过 `autopilot_context_sync` 同步。
- **4 工具收敛 + 默认勾选内置技能**：记忆与同步工具精简为 4 个（`autopilot_context_sync`、`autopilot_memory_find`、`autopilot_runtime_write`、`autopilot_memory_propose`），复用 DSH 原生读文件/grep；随包内置并默认勾选 `autopilot-memory` 技能（自动注入总管与 Worker，开箱即用）。

---

## 4. 迭代路线图（v0.3 → v0.5 已全量落地）

| 阶段 | 状态 | 核心交付内容 |
| :--- | :--- | :--- |
| **v0.3 基线** | ✅ 已实现 | DSH `0.2.2-rc.5` 双端挂载、基础 4 列看板 + 右侧停靠、原生 `dsh-schedule` 代理、`Alt+K` 快捷捕获、初版三层记忆中控台与单测 |
| **v0.4（Phase 0–3）** | ✅ 已完成 | 双轨文件记忆（`long_term/` + `runtime/` + `inbox/` + `FileMemoCache` + Git commit）、侧栏双入口 + 隐身总管工作区、移除独立 `SchedulesTab` 与新建任务融合自动化、Hermes 对齐 5 列看板 & Side Drawer、完善 `HeartbeatEngine` 守门员 5 项缺口 |
| **v0.5 · Phase 0（KV 遥测基线）** | ✅ 已完成 | `src/telemetry.ts`、`GET /api/autopilot/telemetry`、`kv_telemetry.json` 与工作台顶栏 KV 指标；真机实证 DSH 每步 tool call 重算 `systemPrompt` |
| **v0.5 · Phase 1（KV-Safe 冻结与尾部同步）** | ✅ 已完成 | `src/context-sync.ts`：`systemPrompt` 压缩间字节级 0 变更冻结、中场 `[Memory File Diff]`、双阈值（10 真实用户轮 / 90 分钟）+ 压缩重基线 + Hash Delta + 0 字节跳过、`autopilot_context_sync` |
| **v0.5 · Phase 2（一次性便宜模型分诊）** | ✅ 已完成 | `src/triage.ts`：三级漏斗分诊会话（`autopilot-triage-*`）、`triageModel` / `triageEnabled` 配置、`NO_ACTION` 零污染主会话历史、异常安全回退 |
| **v0.5 · Phase 3（单一真相源与宿主审计）** | ✅ 已完成 | `board.md` 机械 YAML 头由 `tasks.json` 自动投影、工作区 `profile.md` 一键生成提案流、`long_term/` 宿主 `git status` 脏改动检测与一键回滚/提交 |
| **v0.5 · Phase 4（4 工具 + 内置技能 + 零 Key 提炼）** | ✅ 已完成 | 记忆工具收敛为 4 个、`skills/autopilot-memory/` 技能包与 `src/skills.ts` 默认勾选自动注入、前端 4 模型选择（含 `memoryModel` / `triageModel`）与零 API Key `autopilot-distill-*` 提炼 |

---

## 5. 成功验收标准

1. **文档即规范**：新接手者仅阅读 [README.md](../README.md)、[ARCHITECTURE.md](./ARCHITECTURE.md)、[MEMORY_CONTEXT.md](./MEMORY_CONTEXT.md) 与 [MEMORY_SKILL_AND_KV.md](./MEMORY_SKILL_AND_KV.md)，半天内即可无歧义理解全部设计与代码边界。
2. **长期运行稳、KV 命中高、主会话干净**：连续多轮对话与文件修改期间 `systemPrompt` 字节变更率为 `0%`；例行巡检 `NO_ACTION` 零污染 `autopilot-master` 历史；总管自动匹配工作区并依托经审批的 `profile.md` 准确拆派。
3. **开箱即用、权限清晰**：安装后无需手动软链技能或配置外部提炼 API Key 即可完整运行；用户一眼分清系统 A（0 审批自动更新）与系统 B（审批入库 + Git 审计回滚），并可自由指定总管 / 子任务 / 巡检 / 记忆 4 个角色模型。
4. **心跳零漏醒、界面克制统一**：推迟任务准时唤醒不漏单，运行中任务不被误打断，安静时段不乱烧 Token；看板与记忆中心分别对齐 Hermes 与 Magpie 的成熟交互习惯。
