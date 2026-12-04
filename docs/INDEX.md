# 功能与代码索引（dsh-autopilot v0.5）

> 用途：不需要读完全部源码，一分钟定位“某个功能写在哪里、当前实现状态如何”。  
> 规则：第 1 节严格反映当前磁盘实际代码（v0.5 已全量实装）；每次新增、迁移或删除模块时同步更新本表。

---

## 1. 当前源码模块（v0.5 · 已适配 DSH `0.2.2-rc.5`）

| 模块 / 功能 | 文件位置 | 职责简述 | 状态 |
| :--- | :--- | :--- | :--- |
| **插件入口与生命周期** | [src/index.ts](../src/index.ts) | 导出 `name`、`inject`、`apply(ctx, config)`、`createAutopilot`；用 `ctx.effect` 与 `ctx.inject(['webServer'])` 挂载路由及热重载卸载；启动后初始化绑定至专属 `stateDir` (`masterCwd`) 的 `autopilot-master` | ✅ 已实现 |
| **核心领域类型与 DSH 契约** | [src/types.ts](../src/types.ts) | 5 列 `Task`/`TaskView`、`AutopilotSettings`（含 `triageModel` / `memoryModel` / `triageEnabled` / `enabledSkills`）、KV 遥测/同步类型、双轨记忆与 Git 审计类型、DSH 鸭子类型契约 | ✅ 已实现 |
| **会话路由、分诊与提炼调度** | [src/router.ts](../src/router.ts) | `SessionRouter`：总管冻结前缀接入、一次性分诊（`autopilot-triage-*`）与免 Key 旁路提炼（`autopilot-distill-*`）调度、工作区 `profile.md` 提案派发、`board.md` 机械头自动同步、5 列投影与 SSE 总线 | ✅ 已实现 |
| **KV-Safe 冻结与尾部增量引擎** | [src/context-sync.ts](../src/context-sync.ts) | Phase 1 `MasterContextSync`：两次压缩/重开间字节级冻结 `systemPrompt`；长期记忆变更与 Layer 2（`dispatch_state.md` / 活跃区 `board.md` / 活跃任务 / 索引概览）走尾部 Full Snapshot（10 真实用户轮 / 90 分钟双阈值 + 压缩重置）/ Hash Delta / 0 字节跳过 | ✅ 已实现 |
| **总管 KV 缓存与前缀遥测** | [src/telemetry.ts](../src/telemetry.ts) | Phase 0 可观测性基线：记录 `systemPrompt.section` 单轮求值峰值与字节变更归因、解析多厂商 `prompt_cache_hit_tokens` 与嵌套 `usage` 命中率、采集 DSH 事件与 `usage` 键名、统计分诊拦截数并落盘 `runtime/orchestrator/kv_telemetry.json` | ✅ 已实现 |
| **一次性巡检分诊协调器** | [src/triage.ts](../src/triage.ts) | Phase 2 `TriageCoordinator`：心跳/Inbox 路由至便宜模型一次性分诊会话，`NO_ACTION` 零污染主管历史，支持纯文本回退解析与错误降级；同时提供 `autopilot-triage-*` / `autopilot-distill-*` 会话前缀判定 | ✅ 已实现 |
| **内置技能自动加载器** | [src/skills.ts](../src/skills.ts) | 自动扫描包内 `skills/<name>/SKILL.md`（走 `FileMemoCache`）、默认启用 `autopilot-memory`、并入 `/catalog` 并直注总管冻结 Layer 1 与 Worker 提示词（无需手动软链） | ✅ 已实现 |
| **提示词与上下文模板** | [src/prompts.ts](../src/prompts.ts) | `compileMasterContext`、`buildWorkerPrompt`、`buildTriagePrompt`、`buildDistillPrompt`、`buildWorkspaceProfileProposalPrompt`、`formatInboxBatch`、`formatTriageEscalation` | ✅ 已实现 |
| **HTTP + SSE 桥接与全量路由** | [src/bridge.ts](../src/bridge.ts) | `AutopilotBridge`：`/api/autopilot/*` 同源 REST + SSE（含信任围栏）、`/telemetry`、`/memory/audit{,/revert,/commit}`、`/memory/workspace-profile`、`/memory/distill`（免 Key 一次性会话）、原生 `dsh-schedule` 代理与 `/heartbeat/nudge` | ✅ 已实现 |
| **FileMemo 校验缓存与并发锁** | [src/filememo.ts](../src/filememo.ts) | `FileMemoCache`（stat + SHA-256 字节校验 + `readParsed` 解析结果缓存）、`atomicWriteFile` 与 `withFileLock` 并发锁 | ✅ 已实现 |
| **双轨文件记忆与 Git 审计** | [src/dual-memory.ts](../src/dual-memory.ts) | `DualMemoryStore`：`long_term/`（自动 Git commit + `git status` 脏改动审计/回滚/确认）+ `runtime/`（`projectBoardMetadata` 由 `tasks.json` 投影 `board.md` 机械头、受控 `writeRuntimeMarkdown`、`sessions/*.jsonl` 单调 `event_id`）+ `inbox/{pending, archived}` 与 `headings`/`tags` 索引检索 | ✅ 已实现 |
| **记忆管理与候选区流转** | [src/memory.ts](../src/memory.ts) | `MemoryManager`：整合二合一 `find()`、结构化提案 `proposeCandidate()`、审批、Git 审计、`tidyMemories()`（整理去重）与外置提炼兼容 | ✅ 已实现 |
| **持久化存储** | [src/store.ts](../src/store.ts) | `AutopilotStore`：原子读写 `tasks.json`、`settings.json`（默认 `autoSelectWorkspace: true`、`triageEnabled: true`、`enabledSkills: ['autopilot-memory']`）及兼容三层记忆 | ✅ 已实现 |
| **4 精简记忆/同步工具与调度工具** | [src/tools.ts](../src/tools.ts) | 收敛为 4 个记忆/同步工具（`autopilot_context_sync`、`autopilot_memory_find`、`autopilot_runtime_write`、结构化 `autopilot_memory_propose`）+ 任务/工作区/通知/分诊裁决工具（按 `master / worker / triage / distill` 最小权限隔离） | ✅ 已实现 |
| **确定性心跳守门员引擎** | [src/heartbeat.ts](../src/heartbeat.ts) | `HeartbeatEngine`：0-Token 看板推迟唤醒穿透 `quietHours`、运行中 Worker 忙碌保护、启动 5s 补偿、一次性 `nextNudgeAt` 清空、`wake_worker` 自动拉起与手动 `nudge()` | ✅ 已实现 |
| **Event Inbox 队列** | [src/inbox.ts](../src/inbox.ts) | `EventInbox`：`inbox.json` 持久队列、`dedupeKey` 去重、串行批量消费 | ✅ 已实现 |
| **外部事件与记忆投递 CLI** | [scripts/autopilot-push.mjs](../scripts/autopilot-push.mjs) | 零依赖 Node CLI（`autopilot-push` / `npm run push`），基于编译产物 `lib/index.js` 支持本地写文件或 HTTP 直投运行中 DSH | ✅ 已实现 |
| **手机推送 Outbox** | [src/notify.ts](../src/notify.ts) | `sendPhoneNotification`（Bark / ntfy / 飞书 / Generic）与 `isQuietTime` | ⏸️ 接口就绪，默认不启用 |
| **双端构建与包清单** | [scripts/build-host.mjs](../scripts/build-host.mjs)、[scripts/build-client.mjs](../scripts/build-client.mjs)、[cordis.bundle.yml](../cordis.bundle.yml)、[package.json](../package.json)、[LICENSE](../LICENSE) | `esbuild` 分别输出宿主纯 ESM 入口 [lib/index.js](../lib/index.js) 与 DSH 浏览器包 [lib/client.js](../lib/client.js)，声明 `bin`、`check`、`prepack`、`dsh.bundle.patch`、`dsh.client` 与 `skills` 分发目录 | ✅ 已实现 |
| **CI/CD 自动化工作流** | [.github/workflows/ci.yml](../.github/workflows/ci.yml)、[.github/workflows/release.yml](../.github/workflows/release.yml) | Node 22/24 双矩阵构建与 `lib/` 一致性校验、`v*` Tag 自动校验版本号、打 `.tgz` 冒烟测试并发布 npm & GitHub Release | ✅ 已实现 |
| **客户端入口与实时状态** | [src/client/index.tsx](../src/client/index.tsx)、[src/client/api.ts](../src/client/api.ts)、[src/client/store.ts](../src/client/store.ts)、[src/client/styles.ts](../src/client/styles.ts)、[src/client/types.ts](../src/client/types.ts)、[src/client/react-shim.d.ts](../src/client/react-shim.d.ts) | 侧栏双入口（`总管助理` `order: -101` + `看板` `order: -100`）、SSE 实时同步、工作区记忆与 5 秒撤销、DSH 原生 `--dsw-alias-*` 主题样式表 | ✅ 已实现 |
| **工作台、5 列看板、抽屉与浮层** | [AutopilotWorkbench.tsx](../src/client/components/AutopilotWorkbench.tsx)、[KanbanBoard.tsx](../src/client/components/KanbanBoard.tsx)、[TaskCard.tsx](../src/client/components/TaskCard.tsx)、[TaskDrawer.tsx](../src/client/components/TaskDrawer.tsx)、[CreateTaskModal.tsx](../src/client/components/CreateTaskModal.tsx)、[RightDockKanban.tsx](../src/client/components/RightDockKanban.tsx)、[SidebarItems.tsx](../src/client/components/SidebarItems.tsx)、[GlobalOverlay.tsx](../src/client/components/GlobalOverlay.tsx)、[Icons.tsx](../src/client/components/Icons.tsx)、[helpers.ts](../src/client/components/helpers.ts) | 顶栏 KV 遥测徽标、默认配置 4 模型自选（总管/子任务/分诊/记忆）与默认勾选技能、侧栏隐藏总管与 `triage/distill` 临时行、5 列空列折叠、`BoardSwitcher`、搜索、`Nudge`、Hermes 对齐 **Side Drawer 抽屉**与 4 模式新建弹窗 | ✅ 已实现 |
| **记忆中心 UI（Magpie 对齐）** | [src/client/components/MemoryHub.tsx](../src/client/components/MemoryHub.tsx) | `long_term/` 脏改动安全审计告警条（Diff / 一键回滚 / 确认 Commit）、工作区 `profile.md` 状态与一键生成提案、记忆模型自选、双轨 `.md` 索引树 + 在线编辑、`inbox/pending/` 审批流、免 Key 立即提炼与整理去重 | ✅ 已实现 |
| **双轨记忆与自压缩技能包** | [skills/autopilot-memory/SKILL.md](../skills/autopilot-memory/SKILL.md)、[examples.md](../skills/autopilot-memory/examples.md)、[templates/](../skills/autopilot-memory/templates/) | 面向总管与 Worker 的标准 Agent Skill（默认勾选直注）：4 工具速查、双轨分流、5 条纪律（2-Action / 3-Strike / 5 问自检）、原生压缩前后与自瘦身规则、4 份模板与正反例 | ✅ 已实现 |
| **自动化单测** | [test/autopilot.test.ts](../test/autopilot.test.ts)、[test/client-bundle.test.ts](../test/client-bundle.test.ts) | 22 组自动化单测覆盖后端全链路、Phase 0 KV 遥测、Phase 1 冻结/尾部增量、Phase 2 一次性巡检分诊（含重启与投递失败恢复）、Phase 3 单一真相源与 Git 审计、Phase 4 4 工具收敛与默认内置 Skill、自选 `memoryModel` 免 Key 提炼、启动性能护栏、守门员心跳、`lib/client.js` VM 沙箱加载、`node_modules` 打包加载校验与 CLI 投递 | ✅ 已实现 |
| **挂载示例** | [cordis.patch.example.yml](../cordis.patch.example.yml) | DSH profile 挂载模板 | ✅ 已实现 |

---

## 2. 文档索引表

| 文档 | 内容摘要 | 状态 |
| :--- | :--- | :--- |
| [README.md](../README.md) / [README.en.md](../README.en.md) | 中英双语开源项目主页（仓库名 `automatic`，默认中文、顶部一键切英文，含 [banner.svg](./assets/banner.svg) 主视觉、核心卖点、架构全景与 30 秒上手指南） | ✅ 最新 |
| [docs/README.md](./README.md) | `docs/` 目录导航 | ✅ 最新 |
| [docs/PRD.md](./PRD.md) | 产品需求、Hub-and-Spoke 协作定位、Non-Goals 与 v0.3 → v0.5 交付总览 | ✅ 最新 |
| [docs/MEMORY_CONTEXT.md](./MEMORY_CONTEXT.md) | 2026-12-03 双轨记忆基线定稿、权限矩阵、Magpie 对齐与 4 大工程避坑 | ✅ 最新 |
| [docs/MEMORY_SKILL_AND_KV.md](./MEMORY_SKILL_AND_KV.md) | v0.5 实装规范：Phase 0 KV 埋点、压缩间冻结前缀、一次性巡检分诊、项目 `profile.md`、4 工具、内置 Skill 与免 Key 提炼 | ✅ 最新 |
| [docs/ARCHITECTURE.md](./ARCHITECTURE.md) | v0.5 双端分层架构、三级唤醒与分诊数据流、KV-Safe 上下文冻结与隐身内部工作区 | ✅ 最新 |
| [docs/CONVENTIONS.md](./CONVENTIONS.md) | 代码规范、DSH `0.2.2-rc.5` 运行时铁律、双轨记忆/KV 冻结与前端构建约束 | ✅ 最新 |
| [docs/GUIDE.md](./GUIDE.md) | 部署挂载、v0.5 日常使用、4 模型自选、KV 遥测核验、CLI/HTTP 外部投递与自检命令 | ✅ 最新 |
| [docs/RELEASE.md](./RELEASE.md) | GitHub Actions CI/CD、版本升级与公开分支同步 5 步流、本机 DSH 升级及高频发布排障 | ✅ 最新 |

---

## 3. 运行时落盘目录（本机 `~/.dsh/autopilot/`）

```text
~/.dsh/autopilot/               # 同时也是总管及临时分诊/提炼会话的专属隐身工作区 (masterCwd)
├── .gitignore                  # 忽略 runtime/ 与 inbox/
├── tasks.json                  # 任务列表（含 triage/schedule/snoozeAction；不含 running 瞬态）
├── inbox.json                  # EventInbox 持久事件队列
├── settings.json               # autoSelectWorkspace、4 模型配置、triageEnabled、enabledSkills（默认含 autopilot-memory）
├── long_term/                  # 【系统 B：独立 Git 仓库，仅审批/人工修改；宿主 git status 审计】
│   ├── global/
│   │   ├── persona.md
│   │   ├── user_profile.md
│   │   └── proactive_policy.md
│   └── workspaces/<ws_id>/
│       ├── profile.md          # 工作区项目画像（≤300 tokens，经提案审批入库）
│       ├── rules.md
│       └── knowledge/*.md
├── runtime/                    # 【系统 A：高频运行态工作记忆 · Agent 自行直写，无需审批】
│   ├── orchestrator/
│   │   ├── dispatch_state.md   # 总管跨区调度态快照
│   │   ├── kv_telemetry.json   # Phase 0 KV 缓存与前缀变更遥测落盘
│   │   └── notes/*.md          # 总管可选临时笔记
│   └── workspaces/<ws_id>/
│       ├── board.md            # YAML 机械头由 tasks.json 自动投影 + Agent 叙述节
│       ├── scratchpad.md       # 调研发现与 3-Strike 报错记录表
│       ├── plans/<task>.md     # 单复杂任务可选子计划
│       └── sessions/<sess_id>.jsonl
└── inbox/                      # 【旁路提案卡片区】
    ├── pending/*.md
    └── archived/*.md
```
