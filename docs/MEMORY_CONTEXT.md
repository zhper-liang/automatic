# 双轨记忆系统与 4 层上下文拼装设计定稿（dsh-autopilot v0.4）

> **定稿日期**：2026 年 12 月 3 日（v0.4 双轨记忆基线；v0.5 的 KV-Safe 前缀冻结、尾部增量同步、便宜模型分诊、`profile.md`、`board.md` 自动投影与 4 工具 + 记忆技能演进请继续阅读 [MEMORY_SKILL_AND_KV.md](./MEMORY_SKILL_AND_KV.md)）
> **适用范围**：本文档完整沉淀「1 个主动型总管 + 多个物理隔离工作区 + 多独立会话」的记忆架构选型、双轨设计定稿、4 层无状态上下文编译规范、`yetone/magpie` 记忆模块对齐清单以及关键工程避坑结论。接手人仅通过本文档即可理解全部设计意图并直接进入开发落地。

---

## 1. 背景与核心设计意图

我们要构建的是一个面向个人的多任务智能体系统，拓扑结构为三层：

`1 个全局总管 (Orchestrator)` → `多个按领域/项目物理隔离的工作区 (Workspaces)` → `每个工作区内的多个独立会话 (Sessions)`。

在 `dsh-autopilot` 中，这三层映射到 DeepSeek Harness (DSH) 运行时：
- **全局总管**：专属主会话 `autopilot-master`（从侧栏最前「总管助理」栏直达，绑定专属目录 `~/.dsh/autopilot` 并在侧栏隐藏重复会话行与内部工作区），负责主动巡检、跨工作区桥接协调与任务拆派（按需结合工作区上下文自动选择目标工作区）。
- **工作区**：由 DSH `workspaceRegistry` 与项目目录（`cwd`）隔离的独立领域/代码仓库（如 `dev_agent`、`life_admin`）。
- **独立会话**：每个看板任务绑定的独立 DSH 子会话 `autopilot-task-<id>`。

与传统对话机器人相比，本系统有三个核心诉求与架构取舍：

1. **总管需要频繁「主动上下文」**：总管不是被动等用户提问，而是会按事件或心跳主动醒来巡检各工作区进度、协调跨区冲突，并在需要时主动临时挂载某个工作区或会话的细节，处理完立刻卸载。
2. **放弃「满了就压缩（Compaction）」与纯向量 RAG**：传统长对话靠反复摘要压缩会导致早期精确信息退化；纯向量库则存在「黑盒、难调试、人工难改」的问题。本方案顺应 2025–2026 年 Manus Context Engineering、Letta MemFS 与 Claude Managed Agents Memory 的文件优先（File-First）趋势，采用**全文件化记忆 + 状态投影式上下文（Compiled Context）**。
3. **实行「双轨记忆系统」分离实时性与可控性**：
   - **系统 A（运行态工作记忆）**：总管与工作区会话按需直接读写，保证日常任务推进不卡壳。
   - **系统 B（长期沉淀记忆）**：旁路模型只按用户需要做总结提案并放入候选区；具体是否写入正式 `.md` 文件、写入哪份文件，完全由用户拍板决定。

---

## 2. 双轨记忆系统对比

| 维度 | 系统 A：运行态工作记忆（实时驱动） | 系统 B：长期沉淀记忆（提案补充） |
| :--- | :--- | :--- |
| **核心定位** | 支撑总管调度与各工作区日常推进 | 沉淀跨阶段、跨项目复用的偏好、规范与核心知识 |
| **写入主体** | 总管 & 工作区会话按需直接修改 | 旁路模型按需提炼进候选区，用户决定是否写入及写入路径 |
| **典型文件** | 总管调度态、工作区实时面板 `board.md`、临时笔记、会话日志 | `global/user_profile.md`、工作区长期规范 `rules.md` 与知识库 |
| **运行特点** | 高频、可变、不阻塞流程，允许按需覆写 | 低频、高信噪比、防污染，零静默漂移 |

---

## 3. 最终版目录结构与 Git 版本策略

采用物理目录隔离两套记忆与提案区。在 DSH 宿主中，`agent_home/` 对应插件状态根目录 `~/.dsh/autopilot/`（可通过 `stateDir` 配置）：

```text
agent_home/                              # DSH 默认落地路径：~/.dsh/autopilot/
├── long_term/                           # 【系统 B：长期沉淀记忆 · 仅人工/审批写入，Agent 只读】
│   ├── global/
│   │   ├── persona.md                   # 总管人设与调度原则（进固定前缀）
│   │   ├── user_profile.md              # 长期个人画像、跨区偏好（进固定前缀）
│   │   └── proactive_policy.md          # 主动提醒与免打扰策略（进固定前缀）
│   └── workspaces/
│       └── <ws_id>/                     # 示例：dev_agent / life_admin（与工作区目录映射）
│           ├── rules.md                 # 本工作区长期规范（本区会话前缀）
│           └── knowledge/               # 本工作区长期知识沉淀（按需读取）
│               └── *.md
│
├── runtime/                             # 【系统 A：运行态工作记忆 · Agent 按需直接读写】
│   ├── orchestrator/
│   │   ├── dispatch_state.md            # 总管跨区调度状态与全局待办
│   │   ├── cooldown.json                # 主动提醒冷却状态（脚本维护）
│   │   └── recent_turns.jsonl           # 总管近期少量交互尾流
│   └── workspaces/
│       └── <ws_id>/
│           ├── board.md                 # 本工作区实时面板（暴露给总管）
│           ├── scratchpad.md            # 本工作区内临时协作笔记
│           └── sessions/
│               └── <sess_id>.jsonl      # 会话原始日志（Append-only，唯一无损真相源）
│
└── inbox/                               # 【旁路提案区 · 旁路模型唯一可写】
    ├── pending/                         # 待用户审核的候选记忆卡片
    └── archived/                        # 已批准入库或已丢弃留档
```

### Git 版本管理约定

- **仅对 `long_term/` 目录纳入精细的 Git 版本控制**：每次人工编辑或审批入库生成一条带 `candidate_id` 的干净 commit，便于审计和 `git revert`。
- **将 `runtime/` 和 `inbox/` 加入 `.gitignore`**（可按需做独立本地快照），避免高频运行态改写污染长期记忆的版本历史。

### 从当前 v0.3 存储向 v0.4 双轨目录的迁移映射

当前 [src/store.ts](../src/store.ts)（v0.3 基线）采用 `~/.dsh/autopilot/memory/{candidates.json, master/, all-projects/, projects/<key>/}`。Phase 1–2 升级时按如下映射无损迁移：

| v0.3 现有位置 | v0.4 双轨目标位置 | 说明 |
| :--- | :--- | :--- |
| `memory/master/items.json` | `long_term/global/persona.md` + `proactive_policy.md` | 总管调度人设与偏好进入 Layer 1 固定前缀 |
| `memory/all-projects/items.json` & `memory/profile.md` | `long_term/global/user_profile.md` | 长期个人画像与跨区通用偏好 |
| `memory/projects/<key>/items.json` | `long_term/workspaces/<ws_id>/rules.md` | 工作区长期规范；长笔记迁入 `knowledge/*.md` |
| `memory/notes/*.md` | `long_term/workspaces/<ws_id>/knowledge/*.md` 或 `long_term/global/` | 按关联工作区或全局归档 |
| `memory/candidates.json` | `inbox/pending/<candidate_id>.md`（+ 索引缓存） | 升级为带 YAML frontmatter 与原文依据的提案卡片 |
| `tasks.json` + 瞬态会话输出 | `runtime/orchestrator/dispatch_state.md` + `runtime/workspaces/<ws_id>/board.md` | 运行态面板与调度态分离 |

---

## 4. 读写权限边界与并发保护

| 角色 | 系统 B (`long_term/`) | 系统 A (`runtime/`) | 提案区 (`inbox/`) |
| :--- | :--- | :--- | :--- |
| **总管（Orchestrator）** | 只读（`global/` 常驻，工作区按需读） | 写 `orchestrator/`；只读各工作区 `board.md` 及会话 | 只读待审计数（用于顺手提醒） |
| **工作区会话（Session）** | 只读（`global/user_profile.md` + 本区 `rules.md`/`knowledge/`） | 仅读写所属工作区的 `board.md`、`scratchpad.md` 和自身日志 | 无权限 |
| **旁路模型（Sidecar）** | 只读（用于查重，避免重复提案） | 按需只读指定会话日志与工作笔记 | 仅写 `inbox/pending/` |
| **用户（Human）** | **唯一写权限**（审批入库或直接手工编辑） | 随时可读可改 | 审批（批准入库 / 改路径 / 丢弃） |

### 并发与隔离原则

- **跨工作区默认隔离**：不同工作区的会话互不可见；出现跨区依赖（例如工作区任务冲突影响生活日程）时，由总管在全局视角发现并显式桥接上下文。
- **同工作区写保护**：同一工作区内若有多个活跃会话更新 `board.md`，必须使用文件锁（如 `flock`）+「写临时文件再原子 `rename`」，防止并发写坏文件。

---

## 5. 总管主动机制与 4 层上下文拼装规范

### 5.1 两级唤醒机制

总管不直接靠定时心跳高频调大模型，而是拆分两层：

1. **第一层（确定性守门员脚本）**：检查 `board.md` 的更新时间、任务是否到达 `next_check_at`、是否有子会话刚完结、以及 `cooldown.json` 冷却期。**无增量变化则直接休眠（0 Token），不唤醒总管**。
2. **第二层（总管主脑）**：只在命中触发条件或收到用户消息时唤醒。若总管判断当前无需打扰用户，直接输出静默标记（如 `NO_ACTION`），由外层程序拦截不推送。

> **实现状态（v0.4 已落地）**：[src/heartbeat.ts](../src/heartbeat.ts) 已升级为两级守门员模型，支持启动补偿 tick、0-Token 推迟唤醒穿透 `quietHours`、忙碌 Worker 保护、一次性 `nextNudgeAt` 清空以及看板手动 `Nudge` 触发。

### 5.2 总管 4 层无状态上下文拼装顺序

客户端每次唤醒总管时，不依赖服务端有状态 Thread，而是由代码按以下 4 层顺序从文件实时编译 `messages` 数组：

```mermaid
flowchart TB
  L1["Layer 1 · 固定前缀 (Static Prefix): Tools Schema -> global/persona.md -> user_profile.md -> proactive_policy.md (严禁时间戳与动态状态)"]
  L2["Layer 2 · 运行态全局面板 (Compiled Dashboard): 当前时间 + 触发信号 -> dispatch_state.md -> 各活跃区 board.md (200-350 tokens) + 可用工作区列表 + pending 待审数"]
  L3["Layer 3 · 临时挂载槽 (Focus Slot · 用完即卸): 平时为空；总管按需拉取某区 knowledge/ 或 sessions/*.jsonl 尾流，巡检结束即卸载"]
  L4["Layer 4 · 近期交互尾流 (Short Recent Tail): runtime/orchestrator/recent_turns.jsonl 最近 3-5 轮交互 + 本次触发输入"]
  L1 --> L2 --> L3 --> L4
```

各层职责与硬约束：

1. **Layer 1 · 固定前缀（Static Prefix）**：工具定义 Schema → `long_term/global/persona.md` → `user_profile.md` → `proactive_policy.md`。**严禁在前缀中放入时间戳或任何动态状态**。
2. **Layer 2 · 运行态全局面板（Compiled Dashboard）**：脚本注入的当前时间与确定性触发信号（如 `[DUE: 已逾期 2 小时]`）→ `runtime/orchestrator/dispatch_state.md` → 所有活跃工作区的 `runtime/workspaces/*/board.md`（每份控制在 **200–350 tokens**）→ 可用工作区摘要清单（支撑**默认工作区由主管自动选择**）→ `inbox/pending/` 待审条数。
3. **Layer 3 · 临时挂载槽（Focus Slot，用完即卸）**：平时为空；当总管决定深挖某个工作区时，通过工具拉取该区 `knowledge/` 或具体 `sessions/<id>.jsonl` 最近若干轮进入当次推理。仅在单次任务/巡检结束边界卸载，下一次唤醒不再携带，避免上下文污染。
4. **Layer 4 · 近期交互尾流（Short Recent Tail）**：`runtime/orchestrator/recent_turns.jsonl` 中最近 3–5 轮交互 + 本次触发输入。

> **实现状态（v0.4 已落地）**：[src/router.ts](../src/router.ts) 已移除 `decorate()` 中的静态快照冻结，每次生成系统提示均通过 [src/filememo.ts](../src/filememo.ts)（stat + SHA-256 校验）与 [src/prompts.ts](../src/prompts.ts) `compileMasterContext()` 动态编译。

### 5.3 工作区面板（`board.md`）触发元数据示例

```markdown
---
workspace_id: dev_agent
status: active
priority: high
waiting_on: sub_session      # user | sub_session | external | none
next_check_at: 2026-12-03T18:00
last_notified_at: 2026-12-03T09:00
active_sessions: [sess_01, sess_04]
---

## 当前状态
正在推进双轨文件记忆架构落地，已完成目录与权限定稿。

## 下一步
等 sess_04 完成上下文编译器原型后，汇总给用户评审。

## 阻塞点
暂无
```

---

## 6. 旁路提案卡片规范与审批流

旁路模型仅按用户需要（或闲时/手动触发）消费完整 Turn 增量，产出结构化提案卡片写入 `inbox/pending/`，格式如下：

```markdown
---
candidate_id: cand_20261203_001
source_session: runtime/workspaces/dev_agent/sessions/sess_04.jsonl (turn 12-18)
suggested_target: long_term/workspaces/dev_agent/knowledge/caching.md
suggested_section: "## 缓存策略"
action: append               # append | replace_section | new_file
status: pending              # pending | approved | rejected
---

### 提炼内容
低频主动巡检（间隔超过缓存 TTL）不开启付费写入型 Prompt Caching，改用精简前缀或隐式缓存模型。

### 原文依据
用户在第 16 轮确认：个人 Agent 巡检偏低频，优先保证单次无缓存成本可控。
```

### 用户审批的 3 种操作

1. **批准入库（Approve）**：按建议路径写入目标 `.md`（支持 `append` / `replace_section` / `new_file`），自动对 `long_term/` 执行一次带 `candidate_id` 的 `git commit`，卡片移入 `inbox/archived/`。
2. **改路径 / 微调入库（Edit & Route）**：修改内容或目标文件（例如将工作区经验提升到 `long_term/global/user_profile.md`）后再落盘并 commit，卡片移入 `inbox/archived/`。
3. **丢弃（Reject）**：标记 `status: rejected` 并归档至 `inbox/archived/`，不污染正式长期记忆。

---

## 7. 复刻 Magpie (`yetone/magpie`) 记忆模块前后端对齐清单

记忆模块不闭门造车，前后端设计直接参考并复刻 [`yetone/magpie`](https://github.com/yetone/magpie) 资源库中的记忆子系统（`internal/filememo`、`internal/memory`、`internal/memdistill`、`/api/memory/*` 以及前端 `Library › Memory`）：

### 7.1 后端对齐点

| Magpie 参考模块 | 职责与核心机制 | 在 `dsh-autopilot` 中的对应实现方向 |
| :--- | :--- | :--- |
| **`internal/filememo`** | **Stat + 字节/内容哈希校验与内存缓存**：不盲信文件系统 `mtime` 粒度，发现变更即刷新解析结果，保证用户手动改 `.md` 即时生效且热读零开销 | 封装轻量 `FileMemoCache`，用于读取 `long_term/**/*.md` 与 `runtime/**/board.md`，彻底消除 `decorate()` 静态冻结快照问题 |
| **`internal/memory`** (`digest.go` / `search.go` / `project.go`) | **预算编译 + 作用域检索**：按全局/项目作用域筛选记忆、控制注入 token 预算（`digest`）、提供统一检索与归并（`Prune`） | 为 Layer 1/Layer 2 编译按 token 预算裁剪的上下文摘要；按工作区 `cwd` 关联全局与项目 `rules.md` / `knowledge/` |
| **`internal/memdistill`** (`memdistill.go` / `dream.go`) | **增量提炼 + 夜间/手动整理**：按完整 Turn 增量消费会话日志输出候选提案；`dream` 周期或手动整理去重、合并碎片条目 | 对接旁路模型读取带 `event_id` + `turn_complete: true` 的 `sessions/*.jsonl`，仅向 `inbox/pending/` 写提案卡片；支持手动「立即提炼 / 立即整理」 |
| **`/api/memory/*` 路由** | 状态查询、候选审批/退回、作用域过滤、搜索、`Read now` / `Tidy now` 手动触发与配置开关 | 在 [src/bridge.ts](../src/bridge.ts) 中扩展 `/api/autopilot/memory/*` 契约，支持卡片审批、路径路由、搜索、手动提炼/整理与 Git 历史查询 |

### 7.2 前端对齐点（复刻 Magpie `Library › Memory`）

重构现有 [MemoryHub.tsx](../src/client/components/MemoryHub.tsx)，对齐 Magpie 资源库内 Memory 页的交互体验：
- **顶部操作与状态栏**：展示当前长期记忆健康度（`long_term/` 文件数、待审提案数、上次提炼时间），提供 **「立即提炼 (Read now)」** 与 **「整理去重 (Tidy now)」** 操作按钮，以及搜索框（支持按内容/路径/作用域筛选）。
- **待审提案卡片流（`inbox/pending/`）**：每张卡片清晰展示 `candidate_id`、来源会话与 Turn 范围（`source_session`）、建议目标路径（`suggested_target` + `suggested_section` + `action`）、提炼正文与**原文依据（可折叠对比）**；支持三种审批动作：**批准入库 / 改路径与微调后入库 / 丢弃**。
- **`.md` 索引视图与双轨文件编辑器（用户显式可见可改）**：
  - 左侧提供清晰的 **Markdown 文件索引树 / 目录视图**：按作用域分组展示所有 `.md` 文件（**系统 B 长期记忆** `long_term/global/{persona.md, user_profile.md, proactive_policy.md}`、`long_term/workspaces/<ws_id>/{rules.md, knowledge/*.md}`，以及 **系统 A 运行态面板** `runtime/orchestrator/dispatch_state.md`、`runtime/workspaces/<ws_id>/{board.md, scratchpad.md}`），每项标出相对路径、最后更新时间、条目/字数与一句话摘要，方便用户一眼定位并查看记忆全貌。
  - 右侧支持点击任意 `.md` 直接预览或在线编辑保存（用户直接修改 `long_term/` 下的 `.md` 时自动生成 Git commit 并通过 `filememo` 立即刷新缓存，下一轮对话即时生效），同时提供版本回退视图与本机路径复制。
- **4 层上下文实时预览**：对照展示总管与工作区会话在下一轮唤醒时实际编译出的 Layer 1–4 注入内容与 Token 估算，确保对模型可见内容完全透明。

---

## 8. 关键工程避坑清单（已核验的真实约束）

在设计定稿过程中，我们对整套架构做过一轮真实性与可行性审计，开发落地时务必避开以下 **4 个坑**：

1. **KV-Cache 成本悖论（冷/热路径分离）**：
   - Anthropic Prompt Caching 默认 5 分钟 TTL 写入溢价为 `1.25×`、1 小时 TTL 为 `2×`（读取为 `0.1×`）；OpenAI 新代模型要求前缀至少 `1,024 tokens` 且默认 30 分钟写入也有 `1.25×` 溢价；Google Gemini 显式缓存按小时收取存储费（截至 2026 年底为 ``$0.50 / 1M tokens / 小时``）。
   - **结论**：密集连续对话时在 Layer 1 末尾打显式缓存断点；低频稀疏巡检（间隔超 TTL）反而会因写入溢价反亏，应关闭付费写入型缓存或改用无写入溢价的隐式缓存模型。
2. **区分「无损真相源」与「有损物化视图」**：
   - `board.md` 属于有损物化视图，唯一无损真相源是 Append-only 的 `sessions/*.jsonl`。对 `board.md` 的 YAML 头部建议用结构化输出 + Schema 校验后再写入，防止格式漂移。
3. **日志游标按完整 Turn 推进**：
   - 旁路模型读取 `sessions/*.jsonl` 时，不要只记录行号（日志轮转或读到半截工具调用都会出错），应在每条日志记录单调递增的 `event_id` 与 `turn_complete: true` 标记，按完整 Turn 消费。
4. **中后期检索演进预留**：
   - 前期（百篇笔记以内）纯 Markdown + grep / 文件读取最轻快；当 `long_term/` 积累到数百篇以上、跨同义词检索出现漏召回时，保持 Markdown 为主存储，外挂一层可随时重建的本地派生混合索引（如 SQLite FTS5 + `sqlite-vec`，参考 Markdown Memory 架构实践）。
