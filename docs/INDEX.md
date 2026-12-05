# 功能与代码索引（dsh-autopilot v0.6）

> 用途：不需要读完全部源码，一分钟定位“某个功能写在哪里、当前实现状态如何”。  
> 规则：第 1 节严格反映当前磁盘实际代码（v0.6 已全量实装）；每次新增、迁移或删除模块时同步更新本表。

---

## 1. 当前源码模块（v0.6 · 已适配 DSH `0.2.2-rc.5`）

| 模块 / 功能 | 文件位置 | 职责简述 | 状态 |
| :--- | :--- | :--- | :--- |
| **插件入口与生命周期** | [src/index.ts](../src/index.ts) | 导出 `name`、`inject`、`apply(ctx, config)`、`createAutopilot` 与模板辅助函数；用 `ctx.effect` 与 `ctx.inject(['webServer'])` 挂载路由及热重载卸载；启动时补齐工作区 0-Token 骨架并保持已有总管懒加载 | ✅ 已实现 |
| **核心领域类型与 DSH 契约** | [src/types.ts](../src/types.ts) | 5 列 `Task`/`TaskView`、`AutopilotSettings`（含 `memorySkillEnabled` / `memoryProposalCooldownMinutes` / `triageModel` / `memoryModel`）、`UnmanagedSessionSummary`、`BootstrapStatus`、日程历史与清理契约、KV 遥测/同步类型与 DSH 鸭子类型契约 | ✅ 已实现 |
| **会话路由、定时融合与提炼调度** | [src/router.ts](../src/router.ts) | `SessionRouter`：总管冻结前缀接入、工作区画像定位摘要与模糊匹配、`listUnmanagedSessions/sendToExistingSession/readSessionTail`（直发未接管会话不强行接管）、O(1) `getMasterTelemetrySummary()`、托管会话过滤广播 SSE、原子 `createScheduledTask` 与 `adoptNativeSchedule`、0-Token `getBootstrapStatus/runBootstrap`、一次性分诊（`autopilot-triage-*`）与提炼/整理会话调度 | ✅ 已实现 |
| **原生日程解析与表单契约** | [src/schedule.ts](../src/schedule.ts) | `parseRrule`、`isOneShotSchedule`、`formatScheduleRule`、`formatRelativeScheduleTime`、`COMMON_TIMEZONES`、`scheduleToFormDraft` 与 `buildScheduleTimingPayload`（支持保留复杂 RRULE、精确时区解析与跳过不存在的月度日期） | ✅ 已实现 |
| **KV-Safe 冻结与尾部增量引擎** | [src/context-sync.ts](../src/context-sync.ts) | Phase 1 `MasterContextSync`：两次压缩/重开间字节级冻结 `systemPrompt`；长期记忆变更与 Layer 2 面板走尾部 Full Snapshot / Hash Delta / 0 字节跳过；提供无副作用 `previewFrozenContext()` | ✅ 已实现 |
| **总管 KV 缓存与前缀遥测** | [src/telemetry.ts](../src/telemetry.ts) | Phase 0 可观测性基线：记录 `systemPrompt.section` 单轮求值峰值与字节变更归因、解析多厂商缓存命中率、统计分诊拦截数并落盘 `runtime/orchestrator/kv_telemetry.json` | ✅ 已实现 |
| **一次性巡检分诊协调器** | [src/triage.ts](../src/triage.ts) | Phase 2 `TriageCoordinator`：心跳/Inbox 路由至便宜模型一次性分诊会话，`NO_ACTION` 零污染主管历史，支持纯文本回退解析与错误降级 | ✅ 已实现 |
| **内置技能自动加载与注册** | [src/skills.ts](../src/skills.ts) | 自动扫描包内 `skills/<name>/SKILL.md`、响应式注册至 DSH 全局 `/` 技能目录、由独立开关 `memorySkillEnabled` 控制总管与 Worker 提示词注入 | ✅ 已实现 |
| **提示词与上下文模板** | [src/prompts.ts](../src/prompts.ts) | `compileMasterContext`、`buildWorkerPrompt`、`buildTriagePrompt`、`buildDistillPrompt`、`buildWorkspaceProfileProposalPrompt`；强化逐项独立匹配工作区与未接管会话直发路由 | ✅ 已实现 |
| **HTTP + SSE 桥接与全量路由** | [src/bridge.ts](../src/bridge.ts) | `AutopilotBridge`：`/api/autopilot/*` 同源 REST + SSE（含信任围栏）、`/sessions`（未接管会话查询/读尾流/直发）、`/bootstrap`、`/telemetry`、`/memory/{files,file,file/rename,search,git/history,git/diff,git/revert,tidy,consolidate,context-preview,audit,workspace-profile,distill}` 与原生日程代理（含 `/schedules/:id/history`、`/schedules/:id/adopt`、`DELETE /schedules/inactive`） | ✅ 已实现 |
| **FileMemo 校验缓存与并发锁** | [src/filememo.ts](../src/filememo.ts) | `FileMemoCache`（stat + SHA-256 字节校验 + `readParsed` 解析结果缓存）、`atomicWriteFile` 与 `withFileLock` 并发锁 | ✅ 已实现 |
| **双轨文件记忆与 Git 审计回退** | [src/dual-memory.ts](../src/dual-memory.ts) | `DualMemoryStore`：0-Token `ensureWorkspaceScaffold()` + `<!-- autopilot:template -->` 占位判定；无 Git 优雅降级启动；`long_term/` 自动 Git commit（提交失败自动回滚防重复追加）+ 3 秒缓存脏改动审计 + 单文件/整库版本回退；`runtime/` `board.md` 自动投影与文件增删改名 | ✅ 已实现 |
| **旧版记忆无损迁移** | [src/legacy-memory.ts](../src/legacy-memory.ts) | 将旧 `memory/` 正式记忆、笔记和候选无损迁入 `long_term/` 与 `inbox/`，保留条目 ID 与时间戳；仅在 Git 提交与提案落盘均成功后清理旧目录，缺 Git 时保留原目录待下次重试 | ✅ 已实现 |
| **记忆条目规范与精确替换** | [src/memory-items.ts](../src/memory-items.ts) | 记忆条目 ID/时间戳注释块解析、行级精确替换与章节层级精确校验 | ✅ 已实现 |
| **会话日志与分批提炼游标** | [src/session-journal.ts](../src/session-journal.ts) | 总管与 Worker 完整对话增量写入 JSONL、防重复写入、长对话分批提炼与乱序回执持久化，重启仅重试未完成批次 | ✅ 已实现 |
| **记忆管理与智能整理** | [src/memory.ts](../src/memory.ts) | `MemoryManager`：中文二元分词 + 英文词元双轨搜索、短 TTL 视图缓存、`proposeFromAgent` 防刷屏门禁（10 小时会话冷却 / 近似去重 / 已存在与历史拒绝跳过）、提案审批/归档恢复、`tidyMemories()` 详细报告与运行态体检、隔离会话 AI 智能整理与免 Key 提炼 | ✅ 已实现 |
| **持久化存储** | [src/store.ts](../src/store.ts) | `AutopilotStore`：带 `FileMemoCache` 缓存的 `tasks.json` / `settings.json` 原子存取 | ✅ 已实现 |
| **4 精简记忆/同步工具与调度工具** | [src/tools.ts](../src/tools.ts) | 收敛为 4 个记忆/同步工具（`autopilot_context_sync`、`autopilot_memory_find`、`autopilot_runtime_write`、带防刷屏冷却与精确章节校验的 `autopilot_memory_propose`）+ 支持 `schedule` 绑定的 `autopilot_task_create`、支持未接管 `sessionId` 直发/读尾流的 `autopilot_task_send/read` 及分诊裁决工具 | ✅ 已实现 |
| **确定性心跳守门员引擎** | [src/heartbeat.ts](../src/heartbeat.ts) | `HeartbeatEngine`：0-Token 看板推迟唤醒穿透 `quietHours`、运行中 Worker 忙碌保护、启动 5s 补偿、一次性 `nextNudgeAt` 清空、`wake_worker` 自动拉起与手动 `nudge()` | ✅ 已实现 |
| **Event Inbox 队列** | [src/inbox.ts](../src/inbox.ts) | `EventInbox`：`inbox.json` 持久队列、`dedupeKey` 去重、串行批量消费 | ✅ 已实现 |
| **外部事件与记忆投递 CLI** | [scripts/autopilot-push.mjs](../scripts/autopilot-push.mjs) | 零依赖 Node CLI（`autopilot-push` / `npm run push`），基于编译产物 `lib/index.js` 支持本地写文件（写入同一待审区）或 HTTP 直投运行中 DSH | ✅ 已实现 |
| **手机推送 Outbox** | [src/notify.ts](../src/notify.ts) | `sendPhoneNotification`（Bark / ntfy / 飞书 / Generic）与 `isQuietTime` | ⏸️ 接口就绪，默认不启用 |
| **双端构建与包清单** | [scripts/build-host.mjs](../scripts/build-host.mjs)、[scripts/build-client.mjs](../scripts/build-client.mjs)、[cordis.bundle.yml](../cordis.bundle.yml)、[package.json](../package.json)、[LICENSE](../LICENSE) | `esbuild` 分别输出宿主纯 ESM 入口 [lib/index.js](../lib/index.js) 与 DSH 浏览器包 [lib/client.js](../lib/client.js)，声明 `bin`、`check`、`prepack`、`dsh.bundle.patch`、`dsh.client` 与 `skills` 分发目录 | ✅ 已实现 |
| **CI/CD 自动化工作流** | [.github/workflows/ci.yml](../.github/workflows/ci.yml)、[.github/workflows/release.yml](../.github/workflows/release.yml) | Node 22/24 双矩阵构建与 `lib/` 一致性校验、`v*` Tag 自动校验版本号、打 `.tgz` 冒烟测试并发布 npm & GitHub Release | ✅ 已实现 |
| **客户端入口、API 与状态层** | [src/client/index.tsx](../src/client/index.tsx)、[src/client/api.ts](../src/client/api.ts)、[src/client/store.ts](../src/client/store.ts)、[src/client/styles.ts](../src/client/styles.ts)、[src/client/types.ts](../src/client/types.ts) | 侧栏双入口（`总管助理` `order: -101` + `看板（自动化任务）` `order: -100`，并隐藏重复原生自动化入口）、冷启动仅发 1 次 `/snapshot`、SSE 去重、记忆页引用计数、`--dsw-*` 原生样式表 | ✅ 已实现 |
| **DSH 原生基础组件与技能选择器** | [DshPrimitives.tsx](../src/client/components/DshPrimitives.tsx)、[SkillPicker.tsx](../src/client/components/SkillPicker.tsx)、[Icons.tsx](../src/client/components/Icons.tsx) | `DshSelect`（带视口边缘自动上翻）、`DshSwitch`、`DshFilterPills`、`DshSplitButton`、`DshFormCard`/`DshFormRow` 与复刻 `/` 菜单的添加式 `SkillPicker` | ✅ 已实现 |
| **工作台、看板、自动化视图与抽屉** | [AutopilotWorkbench.tsx](../src/client/components/AutopilotWorkbench.tsx)、[KanbanBoard.tsx](../src/client/components/KanbanBoard.tsx)、[AutomationView.tsx](../src/client/components/AutomationView.tsx)、[ScheduleDetailDrawer.tsx](../src/client/components/ScheduleDetailDrawer.tsx)、[TaskCard.tsx](../src/client/components/TaskCard.tsx)、[TaskDrawer.tsx](../src/client/components/TaskDrawer.tsx)、[CreateTaskModal.tsx](../src/client/components/CreateTaskModal.tsx)、[RightDockKanban.tsx](../src/client/components/RightDockKanban.tsx)、[SidebarItems.tsx](../src/client/components/SidebarItems.tsx)、[GlobalOverlay.tsx](../src/client/components/GlobalOverlay.tsx)、[helpers.ts](../src/client/components/helpers.ts) | 三视图顶栏（`任务看板 / 自动化任务 / 记忆中心`）、分裂 `+ 新建 [▾]`、5 列折叠看板、原生自动化状态筛选/运行记录/编辑/一键纳入看板、任务与定时抽屉、时区精确提醒、原始值 selector 与 `rAF` 侧边栏防抖 | ✅ 已实现 |
| **原生设置页（设置 → 自动挡）** | [AutopilotSettingsSection.tsx](../src/client/components/AutopilotSettingsSection.tsx) | DSH 原生分组圆角卡片与开关，集中管理工作区调度、4 角色模型、`autopilot-memory` 开关、并入的双轨权限说明、0-Token 一键初始化自检与工作区 `profile.md` 画像操作 | ✅ 已实现 |
| **记忆中心与上下文预览** | [MemoryHub.tsx](../src/client/components/MemoryHub.tsx)、[MemoryContextPanel.tsx](../src/client/components/MemoryContextPanel.tsx) | 统一轨道/工作区筛选与双轨全文检索、`React.memo` 文件树与状态隔离 `.md` 编辑器、核心文件保护重命名/删除、懒加载 Git 历史与单文件/整库回退、整理体检/AI 整理提案、归档恢复与冻结上下文预览 | ✅ 已实现 |
| **双轨记忆与自压缩技能包** | [skills/autopilot-memory/SKILL.md](../skills/autopilot-memory/SKILL.md)、[examples.md](../skills/autopilot-memory/examples.md)、[templates/](../skills/autopilot-memory/templates/) | 面向总管与 Worker 的标准 Agent Skill（注册进 DSH 技能表且默认开启）：4 工具速查、双轨分流、5 条纪律、原生压缩前后自瘦身规则、5 份模板（含 `rules.md`）与正反例 | ✅ 已实现 |
| **自动化单测** | [test/autopilot.test.ts](../test/autopilot.test.ts)、[test/client-bundle.test.ts](../test/client-bundle.test.ts) | 34 组自动化单测覆盖后端全链路、Phase 0–4、旧记忆迁移、无 Git 降级、审批回滚幂等、0-Token 骨架、RRULE 解析、日程采纳/历史/清理、未接管会话直发与提案冷却、性能护栏、打包后 React 组件挂载全路由交互、`node_modules` 沙箱与 CLI | ✅ 已实现 |
| **挂载示例** | [cordis.patch.example.yml](../cordis.patch.example.yml) | DSH profile 挂载模板 | ✅ 已实现 |

---

## 2. 文档索引表

| 文档 | 内容摘要 | 状态 |
| :--- | :--- | :--- |
| [README.md](../README.md) / [README.en.md](../README.en.md) | 中英双语开源项目主页（默认中文、顶部一键切英文，含 [banner.svg](./assets/banner.svg) 主视觉、核心卖点、架构全景与 30 秒上手指南） | ✅ 最新 |
| [CHANGELOG.md](../CHANGELOG.md) | v0.5.0 → v0.6.0 版本变更明细 | ✅ 最新 |
| [docs/README.md](./README.md) | `docs/` 目录导航 | ✅ 最新 |
| [docs/PRD.md](./PRD.md) | 产品需求、Hub-and-Spoke 协作定位、Non-Goals 与 v0.3 → v0.6 交付总览 | ✅ 最新 |
| [docs/MEMORY_CONTEXT.md](./MEMORY_CONTEXT.md) | 2026-12-03 双轨记忆基线定稿、权限矩阵、Magpie 对齐与 4 大工程避坑 | ✅ 最新 |
| [docs/MEMORY_SKILL_AND_KV.md](./MEMORY_SKILL_AND_KV.md) | KV-Safe 实装规范：Phase 0 KV 埋点、压缩间冻结前缀、一次性巡检分诊、项目 `profile.md`、4 工具、内置 Skill 与免 Key 提炼 | ✅ 最新 |
| [docs/ARCHITECTURE.md](./ARCHITECTURE.md) | v0.6 双端分层架构、三级唤醒与分诊数据流、自动化原生融合、KV-Safe 冻结与性能优化 | ✅ 最新 |
| [docs/CONVENTIONS.md](./CONVENTIONS.md) | 代码规范、DSH `0.2.2-rc.5` 运行时铁律、双轨记忆/KV 冻结与前端组件构建约束 | ✅ 最新 |
| [docs/GUIDE.md](./GUIDE.md) | 部署挂载、v0.6 日常使用、0-Token 初始化、4 模型自选、自动化融合、KV 遥测核验与 CLI 投递 | ✅ 最新 |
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
