# 系统架构设计文档 — dsh-autopilot

> 本文说明 `dsh-autopilot` **v0.5** 作为 DeepSeek Harness (DSH `0.2.2-rc.5`) 双端 Cordis 插件的分层架构与实现细节。双轨记忆底座见 [MEMORY_CONTEXT.md](./MEMORY_CONTEXT.md)，v0.5 KV-Safe 上下文、巡检分诊与记忆技能规范见 [MEMORY_SKILL_AND_KV.md](./MEMORY_SKILL_AND_KV.md)。

---

## 1. 总体双端分层架构

`dsh-autopilot` 围绕 Anthropic《Building Always-On Agents》五原语与 **「1 总管 → 多工作区 → 多会话」** 拓扑构建，分为 DSH 底座、宿主端引擎、内置技能包与浏览器工作台四层：

```mermaid
flowchart TB
  subgraph Client["浏览器端工作台 (src/client/ -> lib/client.js)"]
    SideEntry["侧栏最前双入口 + Alt+K 快捷捕获 + 右停靠看板"]
    Workbench["工作台: 前置总管速派 + KV 遥测徽标 + 5 列看板 & Side Drawer"]
    MemUI["记忆中心: 4 模型选择 + 提案审批 + 工作区画像 + long_term Git 审计告警 + .md 编辑器"]
    CreateModal["融合新建弹窗: 分诊 / 立即执行 / 到期执行 / 周期自动化"]
  end

  subgraph DSH["DeepSeek Harness (DSH 底座)"]
    SC["sessionController & workspaceRegistry"]
    Events["Cordis 生命周期事件: agent/created, status, error, disposed"]
    Services["原生服务: webServer, dsh-schedule, skills, pendingInteraction"]
  end

  subgraph Host["宿主端插件 (src/*.ts) + 内置技能 (skills/autopilot-memory/)"]
    Index["index.ts: Cordis 装配与 ctx.effect 热重载清理"]
    Router["router.ts: 主/子/分诊/提炼会话路由与 SSE 推送"]
    CtxSync["context-sync.ts + prompts.ts: 压缩间冻结 Prefix + 尾部 Snapshot/Delta"]
    Triage["triage.ts: 三级漏斗一次性便宜模型分诊 (autopilot-triage-*)"]
    Tel["telemetry.ts: 前缀求值/变更率与 Provider KV 缓存命中采集"]
    HB["heartbeat.ts + inbox.ts: 确定性守门员、推迟唤醒与 EventInbox"]
    Mem["memory.ts + dual-memory.ts + filememo.ts: 双轨存储、board 投影、Git 审计、整理与提炼"]
    Skills["skills.ts + skills/autopilot-memory/: 默认勾选内置记忆技能加载与注入"]
    Bridge["bridge.ts: /api/autopilot/* REST + SSE + 信任围栏"]
    Tools["tools.ts: 总管/Worker/Triage/Distill 角色化工具集 (记忆收敛 4 工具)"]
  end

  subgraph Storage["~/.dsh/autopilot/ (File-First)"]
    LongTerm["long_term/ (系统 B · Git 管理 · 仅审批/人工写 + 宿主脏改动审计)"]
    Runtime["runtime/ (系统 A · 0 审批直写 · board.md 机械头自动投影 + kv_telemetry.json)"]
    InboxDir["inbox/ (pending 提案卡片 & archived 归档)"]
    CoreFiles["tasks.json, inbox.json, settings.json"]
  end

  Client <-->|"同源 HTTP + SSE"| Bridge
  Client -->|"DSH UI Slots"| Services
  Index --> Router & HB & Bridge
  Router <--> SC & Events
  Router --> CtxSync & Triage & Tel & Tools & Inbox & Mem & Skills
  HB --> Router
  Bridge --> Router & Mem & Tel & Skills & Services
  Mem --> LongTerm & Runtime & InboxDir
  Tel --> Runtime
  Router --> CoreFiles
```

---

## 2. 智能体团队协作模型与三级唤醒漏斗

协作采用 **Hub-and-Spoke（单总管 + 多隔离工作区 Worker + 一次性后台分诊/提炼会话）** 模型，通过「看板直通」与「三级漏斗」解耦高频执行、例行巡检与高价值总管协调：

```mermaid
sequenceDiagram
  participant U as "用户 (对话 / 看板 / Alt+K)"
  participant M as "总管会话 (autopilot-master)"
  participant W as "工作区子会话 (Worker)"
  participant G as "一级: Heartbeat 守门员 (0 Token)"
  participant T as "二级: 一次性分诊 (autopilot-triage-*)"
  participant K as "共享看板 (Bridge SSE)"

  U->>M: "随口丢待办或补充指令 (尾部附带 Snapshot/Delta)"
  M->>M: "按冻结前缀 + profile.md + board.md 自动选 cwd"
  M->>W: "autopilot_task_create / send (独立上下文)"
  W->>W: "自主调用 DSH 原生工具 / MCP / autopilot-memory 技能"

  alt "默认路径: 看板直通 (0 总管 Token)"
    W->>K: "autopilot_report (summary / ask / options / deliverables)"
    K-->>U: "SSE 实时推入「需要你处理 / 受阻」"
    U->>W: "点击决策按钮或「补一句」直达原 Worker"
  else "事件唤醒路径: 三级漏斗 (保护 30 天主会话零噪声)"
    G->>G: "检查 snooze / nextNudgeAt / deadline / 忙碌保护 / quietHours"
    G->>T: "有到期或 Inbox 事件 -> 启动便宜模型一次性分诊会话"
    T->>T: "只读查询任务/工作区/记忆，调 autopilot_triage_verdict"
    alt "NO_ACTION (常态 ~90%)"
      T-->>T: "丢弃并清理会话 · 零写入总管历史"
    else "ESCALATE (确需协调/派单/提醒)"
      T->>M: "仅转交 1 条精炼升级摘要 (附带尾部 Snapshot/Delta)"
      M->>K: "跨区统筹、更新 dispatch_state 或通知用户"
    end
  end
```

---

## 3. KV-Safe 冻结前缀与尾部增量同步（`MasterContextSync`）

v0.5 彻底解决 Phase 0 实测发现的 DSH 行为——**DSH 在单次 Run 的每步 tool call 都会重新求值 `systemPrompt.section.text()`**（若其中含时间戳或动态面板，会导致 90%+ 的前缀缓存失效）。[src/context-sync.ts](../src/context-sync.ts) 与 [src/prompts.ts](../src/prompts.ts) 将总管上下文拆分为两条严格隔离的通道：

### 3.1 压缩间 100% 字节级冻结前缀（`systemPrompt.section`）
- **内容**：静态身份、调度纪律、工具规则、`skills/autopilot-memory`（勾选时自动注入），以及当前压缩/冷启动基线时刻冻结的 `long_term/global/*.md`、已审批项目 `long_term/workspaces/<ws>/profile.md`（≤300 tokens）和 `rules.md`。
- **冻结不变量**：在两次原生压缩/会话重开之间，即使人工修改了 `long_term/*.md` 或审批入库了新规则，**绝不中途改写 `systemPrompt`**（变更率为 `0%`）；改动改为在下一轮消息尾部追加极简 `[Memory File Diff]`，兼得「下一轮即生效」与「前缀 KV 零失效」。
- **解冻重编时机**：检测到 DSH 原生 compaction 事件或会话事件数骤减（重开/冷启动）时，由于历史 KV 本就会重建，同步解冻重编一次最新冻结前缀并强制下轮发 Full Snapshot。

### 3.2 尾部增量同步（Layer 2 Snapshot / Hash Delta / 0-Byte Skip）
- **双阈值 + 压缩重基线**：`MasterContextSync` 维护按区块的 SHA-256 指纹与真实用户轮计数：
  - 冷启动、检测到压缩、距上次全量满 `10` 个真实用户轮、或间隔满 `90` 分钟 → 追加 **Full Snapshot**（`dispatch_state.md` ≤2400 字符、活跃工作区 `board.md` ≤1600 字符/区、展开活跃与 48h 内任务并折叠远期计数、记忆索引 2 行概览）；
  - 未达阈值但任一区块（含长记忆文件改动）Hash 变化 → 仅追加 **Hash Delta**；
  - 全部 Hash 未变 → **0 字节跳过**。
- **双通道一致**：通过插件路由（看板速派、`Alt+K`、分诊升级）自动前置尾部块；用户在 DSH 原生侧栏直聊总管时，总管调用 `autopilot_context_sync` 将同等面板拉取到消息尾部，不碰 `systemPrompt`。

### 3.3 专属总管工作区与内部后台会话隐藏
- 总管（`autopilot-master`）绑定至插件专属 `~/.dsh/autopilot`（`masterCwd`），不 `pinSession`、从可用工作区清单排除；
- 一次性分诊会话（`autopilot-triage-*`）与零 API Key 旁路提炼会话（`autopilot-distill-*`）同样从用户侧栏、工作区清单、`nativePending` 卡片与二次蒸馏目标中彻底隔离，用后通过可选 `delete/archive/dispose` 清理。
- 前端通过 `sidebar.session.row.leading` 隐藏锚点（[helpers.ts](../src/client/components/helpers.ts)）隐藏总管及内部后台会话行，确保总管仅从左侧栏最前的 **「总管助理」**（`order: -101`）进入。

---

## 4. 心跳守门员、推迟唤醒与三级分诊

[src/heartbeat.ts](../src/heartbeat.ts) 与 [src/triage.ts](../src/triage.ts) 协同运行（覆盖启动 5 秒补偿、周期轮询与看板手动 `Nudge`）：
1. **0-Token 看板推迟唤醒不受 `quietHours` 阻塞**：`snoozeAction !== 'wake_worker'` 的到期卡片先于免打扰检查直接回流「需要你处理」；
2. **忙碌保护**：`wake_worker` 与跟进提醒触发前先检查 `router.isSessionRunning()`，跳过运行中的 Worker；
3. **一次性与周期冷却解耦**：显式 `nextNudgeAt` 触发后即清空，仅临近 `deadline` 按 `cooldownMinutes` 复查；
4. **三级分诊保护主会话**：当 `settings.triageEnabled !== false`（默认开启）时，Inbox 批次先交 `TriageCoordinator` 派发便宜模型（`settings.triageModel`）一次性评估；`NO_ACTION` 直接静默丢弃（0 写入总管历史），仅 `ESCALATE` 向总管送 1 条精炼摘要；分诊异常时自动回退直达总管不丢事件。

---

## 5. 双轨记忆、单一真相源、内置技能与模型分工

### 5.1 系统 A / 系统 B 边界、自动投影与宿主审计
- **系统 A（`runtime/` · 0 审批直写）**：Agent 通过 `autopilot_runtime_write`（带角色路径作用域与 `flock` + 原子写）直接更新 `dispatch_state.md`、`board.md`、`scratchpad.md`、`plans/*.md`、`notes/*.md`；写入 `board.md` 时**仅写叙述正文**，机械 YAML 头（`status / priority / waiting_on / next_check_at / active_sessions / task_counts`）由 `projectBoardMetadata` 从 `tasks.json` + 实时运行态自动投影生成，且在任务生命周期变更时自动重同步，彻底消除双份真相源漂移。
- **系统 B（`long_term/` · 审批入库 + Git 审计）**：仅人工编辑或 `inbox/pending/` 审批后写入（落盘后经 `FileMemoCache` 立即生效；Git 提交用于审计追踪与一键回滚）。宿主侧通过 `auditLongTermDirtyState()` 执行 `git status --porcelain` 检查未经审批流提交的脏改动，在记忆中心顶部展示告警并提供一键「丢弃回滚」或「确认提交」。
- **项目画像 `profile.md`**：每个工作区通过 `POST /api/autopilot/memory/workspace-profile` 派发轻量 Worker（优先使用 `settings.memoryModel`）阅读仓库文档并产出 ≤300 tokens 的 `long_term/workspaces/<ws>/profile.md` 提案，经用户审批入库。

### 5.2 4 工具收敛与内置默认勾选技能（`src/skills.ts`）
- 记忆与同步工具精简为 **4 个**（移除冗余的 `autopilot_memory_search` / `autopilot_memory_save`）：`autopilot_context_sync`、`autopilot_memory_find`（L0 目录/标题索引 + L1 作用域检索，返回 `absPath` 供 DSH 原生读文件/grep 读取全文）、`autopilot_runtime_write`、`autopilot_memory_propose`；
- 插件随包内置 [skills/autopilot-memory/](../skills/autopilot-memory/)，由 [src/skills.ts](../src/skills.ts) 自动合并进 `/api/autopilot/catalog` 且默认勾选（`DEFAULT_SETTINGS.enabledSkills = ['autopilot-memory']`，可在设置中取消），直接注入总管冻结前缀与 Worker 提示词，无需手工向 DSH 软链即可开箱跑通记忆纪律、Pre/Post-Compaction 与系统 A 自瘦身。

### 5.3 四角色模型分工与零 API Key 旁路提炼
用户可在前端自由选择 4 个角色模型（`masterModel`、`workerDefaultModel`、`triageModel`、`memoryModel`）。点击记忆中心「立即提炼」时：
- 若配置了外部 OpenAI 兼容 `memoryDistiller` 端点，则走独立 HTTP 提炼器；
- 若未配置外部端点，则自动启用 **DSH 原生零 API Key 一次性提炼会话（`autopilot-distill-*`）**，绑定用户自选的 `memoryModel`，仅授予 `autopilot_memory_find` + `autopilot_memory_propose` 两个工具，将近期会话提炼为 `inbox/pending/` 提案卡片后自动清理会话。

---

## 6. 关键工程取舍

1. **先测量再优化（Phase 0 遥测常驻）**：[src/telemetry.ts](../src/telemetry.ts) 持续统计 `promptEvals`、`promptMutations`（拆分 `static` / `dynamic`）、`maxEvalsPerRun` 与多厂商 KV 缓存命中率，实时展示在工作台顶栏并持久化至 `runtime/orchestrator/kv_telemetry.json`，防止后续改动静默回退 KV 命中率。
2. **Start Quiet + 三级漏斗**：99% 时间 0 Token 休眠，例行事件先过便宜模型一次性分诊，主会话 30 天内保持高信噪比与超长 KV 命中周期。
3. **运行态不落盘 + 单一真相源**：`running` 永远从 DSH 实时状态投影，`board.md` 机械头永远从 `tasks.json` 投影，进程重启绝不出现“假运行中”或面板漂移。
4. **DSH `0.2.2-rc.5` 鸭子类型契约**：所有宿主与浏览器 Slot 依赖收敛在 [src/types.ts](../src/types.ts) 与 [src/client/types.ts](../src/client/types.ts)，热重载零泄漏。
