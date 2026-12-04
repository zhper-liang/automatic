# 开发风格与工程规范（dsh-autopilot）

> 原则：**极简、可读、零黑盒、半天能接手传承**。所有新增与重构代码均遵循本规范。

---

## 1. 目录与边界约定

宿主端源码位于 `src/*.ts`，内置技能位于 `skills/`，浏览器端位于 `src/client/`（按端隔离编译）。逻辑分层遵循以下边界约定：

```text
skills/
└── autopilot-memory/    # 随包内置的默认记忆使用技能（SKILL.md / examples.md / templates/*.md）
src/
├── *.ts                 # Node 宿主端（0 外部运行时依赖，直接调用 node:* 与 DSH Cordis 上下文）
│   ├── index.ts         # Cordis 插件入口（name / inject / apply）
│   ├── types.ts         # 核心领域类型与最小 DSH 运行时契约
│   ├── router.ts        # 总管/子任务/分诊/提炼会话路由、状态同步、结构化回报与 board 投影
│   ├── context-sync.ts  # MasterContextSync：压缩间冻结 Prefix + 尾部 Snapshot/Delta + 文件 Diff
│   ├── telemetry.ts     # KvTelemetryTracker：前缀求值/变更统计与多厂商 KV 缓存命中解析
│   ├── triage.ts        # TriageCoordinator：便宜模型一次性巡检分诊会话（autopilot-triage-*）
│   ├── skills.ts        # 内置 skills/ 加载器（自动合入 catalog 并注入总管与 Worker）
│   ├── store.ts         # 任务、配置原子落盘读写（含 DEFAULT_SETTINGS）
│   ├── memory.ts        # 记忆门面、双轨桥接、外部端点提炼与 Tidy 去重
│   ├── dual-memory.ts   # 双轨目录、board.md 机械头投影、L0/L1 检索、提案流与 long_term Git 审计
│   ├── filememo.ts      # stat + SHA-256 动态校验文件缓存（FileMemoCache）
│   ├── inbox.ts         # EventInbox 持久队列与去重
│   ├── heartbeat.ts     # 确定性守门员引擎与推迟唤醒
│   ├── tools.ts         # 角色化工具定义（Master / Worker / Triage / Distill；记忆收敛 4 工具）
│   ├── prompts.ts       # 冻结静态前缀、尾部面板渲染与通知模板
│   ├── bridge.ts        # 同源 /api/autopilot/* HTTP + SSE 桥接层与信任围栏
│   └── notify.ts        # 预留 Outbox 手机推送接口位
└── client/              # 浏览器端（仅用 DSH 壳内置 React + 主题 CSS 变量，严禁引入 node:* 或重型 UI 框架）
    ├── index.tsx        # 客户端入口（注册 DSH UI Slots 与快捷键）
    ├── api.ts           # /api/autopilot/* 客户端请求与 SSE 订阅
    ├── store.ts         # 极简前端订阅状态（同步任务、telemetry、原生 pendingInteraction、记忆提案）
    └── components/      # 按职责拆分的纯 React 组件
```

---

## 2. TypeScript 与代码风格

- **严格类型**：`strict: true`，禁止新增隐式 `any`；仅在与 DSH 动态宿主边界交互处使用最小鸭子类型接口（集中在 `src/types.ts` 与 `src/client/types.ts`），避免把宿主私有类型泄漏到业务逻辑。
- **ESM 显式扩展名**：源码内部相对导入一律使用显式扩展名（如 `./router.ts`），保证 Node 24 原生直跑与 `esbuild` 打包一致无误。
- **函数与文件粒度**：
  - 单文件尽量保持职责单一、控制规模，超过合理体量时按领域拆分模块。
  - 纯数据转换（如事件提取、上下文编译、时间解析、`board.md` 投影与 YAML 解析/校验）保持**无副作用纯函数**，方便直接单测。
- **命名约定**：
  - 文件名：`kebab-case.ts`（React 组件文件：`PascalCase.tsx`）。
  - 工具名：统一 `autopilot_<domain>_<action>` 前缀（如 `autopilot_task_create`、`autopilot_context_sync`、`autopilot_memory_find`、`autopilot_runtime_write`、`autopilot_memory_propose`、`autopilot_triage_verdict`）。
  - 持久化字段：统一 `camelCase`，可选字段缺失时**省略 key**，严禁写入 `undefined`（DSH `isJsonValue` 严格拒绝对象中的 `undefined` 值）。
- **注释规范**：只为**非显而易见的契约、不变量或踩坑原因**写简短注释（例如为什么用 `ctx.effect` 而非 `ctx.on('dispose')`），不写复述代码的废话注释。

---

## 3. DSH `0.2.2-rc.5` 运行时铁律（真机踩坑沉淀）

1. **Cordis 4 生命周期必须用 `ctx.effect`**：
   - Cordis 4 没有 `'dispose'` 事件；所有卸载清理（定时器、事件监听、已装饰会话的工具与 systemPrompt）必须通过 `ctx.effect(() => () => dispose())` 注册，确保 HMR 热重载零泄漏。
2. **显式声明 `export const inject`**：
   - 插件入口必须声明依赖的服务列表（如 `['agents', 'sessionController', 'workspaceRegistry']`），绝不在服务就绪前访问 `ctx.*`。
3. **会话投递契约**：
   - 调用 `ctx.sessionController.prompt(request, signal)` 必须传齐 `requestId`、`sessionId`、`mode: 'queue' | 'steer'`、`content: [{ type: 'text', text }]` 以及必填的第二参数 `AbortSignal`。
4. **事件流读取契约**：
   - 读取 `agent.session.snapshotEvents()` 时按标准 `SessionEvent` 信封解析：`user/message` 只保留 `data.source.kind === 'user'`；`assistant/message` 从 `data.message.content` 中仅提取 `type === 'text'` 块，显式跳过 `reasoning` 与 `assistant/attempt`。
5. **工具返回值契约**：
   - 所有注册到 `agent.ctx.tools` 的工具必须提供 `output: { schema, render }`，且 `execute` 返回值必须严格满足 DSH lossless JSON（无 `undefined`、`NaN`、循环引用或自定义类实例）。
6. **运行态不落盘**：
   - `running` 永远从 DSH 实时 `agent.status === 'running'` 投影，不持久化到 `tasks.json` 或 `board.md`，保证重启后绝不出现“假运行中”。
7. **DSH 每步重算 `systemPrompt.section.text()`**：
   - Phase 0 真机遥测已实证 DSH 会在单次 Run 的每步 tool call 回调 `text()`；严禁在总管冻结前缀中插入动态时间戳或实时面板，否则每次工具调用都会击穿整段历史 KV-Cache。

---

## 4. 数据持久化与并发安全

- **统一数据根目录**：`~/.dsh/autopilot/`，绝不在用户业务代码仓库内生成 `task_plan.md` 等隐藏/规划文件或污染业务 git。
- **原子写入**：所有 JSON 与 Markdown 写入必须走“同目录写临时文件 → `renameSync` 覆盖”流程；多会话并发写入同工作区 `board.md` 与 `runtime/` 文件必须走 `withFileLock` 文件锁。
- **失败回滚**：先落盘再调外部副作用的操作（如 `createTask` 先存任务再建 DSH 会话），若外部调用失败必须在 `catch` 中回滚已落盘记录。
- **零 Token 优先**：用户的纯状态操作（完成、推迟、归档、记忆审核、审计提交/回滚、改配置）**禁止触发 LLM 调用**。

---

## 5. 双轨记忆、KV-Safe 与后台会话铁律（v0.5 定稿规范）

完整细则见 [MEMORY_CONTEXT.md](./MEMORY_CONTEXT.md) 与 [MEMORY_SKILL_AND_KV.md](./MEMORY_SKILL_AND_KV.md)，代码实现必须严守以下约束：

1. **三区物理隔离与写权限边界**：
   - `long_term/`（**系统 B：长期沉淀记忆**）：`global/{persona.md, user_profile.md, proactive_policy.md}` 与 `workspaces/<ws_id>/{profile.md, rules.md, knowledge/*.md}`。**仅用户或审批流可写**；`autopilot_runtime_write` 强制拒绝指向 `long_term/`，且宿主侧通过 `git status --porcelain`（`auditLongTermDirtyState`）持续审计任何绕过审批的脏改动并提供一键回滚/提交。磁盘文件落盘即经 `FileMemoCache` 生效，Git commit 用于审计与可撤回保护。
   - `runtime/`（**系统 A：运行态工作记忆**）：`orchestrator/{dispatch_state.md, cooldown.json, recent_turns.jsonl, kv_telemetry.json}` 与 `workspaces/<ws_id>/{board.md, scratchpad.md, plans/*.md, notes/*.md, sessions/<sess_id>.jsonl}`。高频可变、**0 审批由 Agent 按角色权限直接写**，列入 `.gitignore`；写 `board.md` 必须走 `withFileLock` + 原子 `rename`。
   - `inbox/{pending, archived}`（**旁路提案区**）：所有自动提炼（外部端点或零 Key `autopilot-distill-*`）与 Agent 调 `autopilot_memory_propose` 只能写入 `inbox/pending/`，严禁绕过审批直接修改 `long_term/`；审批后移入 `inbox/archived/`。
2. **`board.md` 单一真相源（机械头自动投影）**：
   - `board.md` 的 YAML 机械元数据（`status / priority / waiting_on / next_check_at / active_sessions / task_counts`）**必须由 `projectBoardMetadata()` 从 `tasks.json` 与实时运行态自动投影生成**，并在任务状态变更时同步刷新；Agent 通过 `autopilot_runtime_write` 更新 `board.md` 时只覆盖叙述正文，严禁手改机械字段导致双份真相源漂移。
3. **总管 `systemPrompt` 压缩间字节级冻结 + `FileMemoCache` 尾部同步**：
   - 读取所有 `.md` 文件必须走 `FileMemoCache`（stat + SHA-256 校验）；
   - 总管活跃期间（两次压缩/重开之间）`systemPrompt.section` 必须保持 **100% 字节级冻结**；期间 `long_term/global/*.md` 或项目 `profile.md` / `rules.md` 发生变化时，由 `MasterContextSync` 在下一轮消息尾部追加 `[Memory File Diff]`，仅在检测到压缩或会话重开时解冻重编基线；
   - Layer 2 动态面板一律走尾部注入，遵循双阈值全量（默认 `10` 真实用户轮 / `90` 分钟）+ 压缩强制全量 + Hash Delta + 0 字节跳过。
4. **4 工具收敛 + 内置默认技能**：
   - 记忆与同步工具严格收敛为 4 个：`autopilot_context_sync`、`autopilot_memory_find`、`autopilot_runtime_write`、`autopilot_memory_propose`（严禁重新引入重复的 `autopilot_memory_search` / `autopilot_memory_save` / `autopilot_memory_read`）；全文读取直接复用 DSH 原生读文件/grep 读取 `absPath`。
   - `skills/autopilot-memory/` 通过 `src/skills.ts` 默认勾选并自动注入总管冻结前缀与 Worker 提示词（用户可在设置中显式取消勾选）。
5. **内部临时会话隔离（`autopilot-triage-*` 与 `autopilot-distill-*`）**：
   - 分诊会话仅授予只读工具 + `autopilot_triage_verdict`；零 Key 提炼会话仅授予 `autopilot_memory_find` + `autopilot_memory_propose`；
   - 两类内部临时会话均**禁止出现在侧栏列表、工作区清单、原生待审交互卡片中，且严禁进入记忆蒸馏输入**，执行完毕立刻清理。

---

## 6. 前端与双端构建约定

- **极简工具链**：后端零运行时依赖；宿主端通过 [scripts/build-host.mjs](../scripts/build-host.mjs) 输出纯 ESM 产物 `lib/index.js`（避免包安装至 `node_modules` 时触发 Node `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`），浏览器端通过 [scripts/build-client.mjs](../scripts/build-client.mjs) 输出 `lib/client.js`（`window.__ModuleLoader__.load` 格式，`react` / `react-dom` external 复用 DSH 壳）。
- **DSH 原生视觉与零原生控件**：统一复用 [DshPrimitives.tsx](../src/client/components/DshPrimitives.tsx)（`DshSelect`、`DshSwitch`、`DshFilterPills`、`DshSplitButton`、`DshFormCard`/`DshFormRow`）与 `--dsw-*` CSS 变量，禁止退回浏览器原生 `<select>`、`<fieldset>` 或原始复选框；所有单色细线 SVG 图标集中在 [Icons.tsx](../src/client/components/Icons.tsx)。
- **侧栏双入口 + 原生自动化融合**：侧栏 `sidebar.panellist` 最前为 **「总管助理」**（`order: -101`）与 **「看板（自动化任务）」**（`order: -100`），通过 CSS `:has()` 隐藏 DSH 侧栏重复的原生「自动化任务」入口，并在工作台提供 `任务看板 / 自动化任务 / 记忆中心` 三视图。
- **冷启动与高频渲染性能铁律**：
  - 客户端冷启动严格只发一次 `/api/autopilot/snapshot`，`/catalog`、`/bootstrap`、`/schedules`、`/memory/files` 与 `/memory/git/history` 全部按需懒加载；
  - 后端 `/snapshot` 必须走 O(1) `getMasterTelemetrySummary()`，严禁复制 `master.session.snapshotEvents()`；`agent/status` 仅对托管会话广播 SSE；
  - 高频流式界面必须使用原始值 selector、`React.memo` 边界（如 `MemoryFileTree` 与独立状态 `MemoryEditorPane`）、`requestAnimationFrame` 合并 DOM 操作，并避免在大面积浮层使用 `backdrop-filter`。
- **操作安全与可撤销**：破坏性或高频状态操作（完成、推迟、删除、丢弃候选）提供 5 秒 Undo Toast 或显式二次确认；Git 提交失败时自动回滚已写文件防止重复追加；已绑定看板的自动化任务锁定目标会话避免脱钩。

---

## 7. 测试、索引与提交门禁

- 每次改动功能模块后必须同步检查并更新 [INDEX.md](./INDEX.md)。
- 每次提交前至少满足：
  1. `npm test` 全部通过（Mock 必须忠实对齐 DSH `0.2.2-rc.5` 真实签名，禁止用简陋假签名自欺欺人）；
  2. `npm run typecheck` 通过；
  3. 若改动 `src/*`，执行 `npm run build` 重新生成 `lib/index.js` 与 `lib/client.js`，确保无报错且产物可被 DSH 及 `node_modules` 正常加载；
  4. 提交信息简洁说明“改了什么、为什么”。
