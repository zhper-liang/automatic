<div align="center">

<img src="./docs/assets/banner.svg" alt="Automatic (dsh-autopilot) — Autonomous Hub-and-Spoke Autopilot for DeepSeek Harness" width="100%" />

<br />
<br />

# Automatic

### 给 DeepSeek Harness 装上真正的「自动挡」

**从手动切窗口的对话工具，进化为能稳跑 30 天不掉线的个人 AI 指挥台。**

<p>
  <strong>简体中文</strong>
  &nbsp;|&nbsp;
  <a href="./README.en.md">English</a>
</p>

<p>
  <img src="https://img.shields.io/badge/Version-v0.5.1-0EA5E9?style=flat-square&logoColor=white" alt="Version v0.5.1" />
  <img src="https://img.shields.io/badge/DeepSeek_Harness-%3E%3D%200.2.2--rc.5-6366F1?style=flat-square" alt="DSH 0.2.2-rc.5+" />
  <img src="https://img.shields.io/badge/Node.js-%3E%3D%2022.19-10B981?style=flat-square&logo=node.js&logoColor=white" alt="Node 22.19+" />
  <img src="https://img.shields.io/badge/Runtime_Deps-0-0F172A?style=flat-square" alt="Zero Runtime Dependencies" />
  <img src="https://img.shields.io/badge/Tests-22%2F22_Passing-22C55E?style=flat-square" alt="22 Tests Passing" />
  <img src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" alt="MIT License" />
</p>

<p>
  <a href="#为什么需要-automatic"><strong>为什么需要 Automatic</strong></a>
  &nbsp;·&nbsp;
  <a href="#五大核心突破"><strong>五大核心突破</strong></a>
  &nbsp;·&nbsp;
  <a href="#架构全景"><strong>架构全景</strong></a>
  &nbsp;·&nbsp;
  <a href="#30-秒极速上手"><strong>30 秒上手</strong></a>
  &nbsp;·&nbsp;
  <a href="#文档与规范"><strong>深度文档</strong></a>
</p>

</div>

---

## 为什么需要 Automatic

当你同时推进 **5 个代码仓库、3 个后台实验、还有脑子里随时冒出来的 10 条待办** 时，传统 AI 编程助手很快就会撞上四堵墙：

1. **窗口地狱**：会话散落在不同目录里，谁跑完了、谁卡在审批、谁报错了，全靠人肉挨个翻标签页。
2. **KV-Cache 暗杀**：随便往 System Prompt 里塞个当前时间或动态列表，每一步 Tool Call 都在打穿几万 Token 的历史缓存——越聊越慢、越跑越贵。
3. **30 天记忆腐烂**：常驻助理跑一周就被例行巡检和 `NO_ACTION` 塞爆上下文，反复压缩失忆；或者直接在你的业务仓库里到处拉 `task_plan.md` 污染 Git。
4. **反向打工陷阱**：每次都得自己挑工作区、配模型、写提示词、盯定时任务——本想请个管家，结果自己成了 AI 的全职项目经理。

> [!IMPORTANT]
> **今天，把这些繁琐全部交给 `Automatic`（npm 包名 `@zhper-liang/dsh-autopilot`）。**
>
> 以 **「1 个隐身总管 → 多个物理隔离工作区 → 多并行子会话」** 的 Hub-and-Spoke 架构为核心，结合 Anthropic《Building Always-On Agents》五原语、**KV-Safe 压缩间前缀冻结**、**便宜模型一次性分诊** 与 **File-First 双轨记忆中心**——**零外部运行时依赖，双端原生融入 DeepSeek Harness 界面。**

### 一眼看懂：手动挡 vs 自动挡

| 维度 | 传统手动挡 DSH | 装上 **Automatic** 之后 |
| :--- | :--- | :--- |
| **派发与切换** | 手动进目录 → 建会话 → 选模型 → 写背景 | 任意页面 **`Alt+K`** 随口丢一句话，总管结合各区画像**自动选工作区、自动派单** |
| **全局进度掌控** | 逐个工作区点开翻对话找状态 | 左侧栏专属 **「总管助理 + 看板」双入口**，5 列折叠看板一屏看全「运行中 / 等你拍板 / 已排期」 |
| **前缀 KV 缓存** | 动态提示词每步重算，前缀反复失效 | 两次压缩间 **`systemPrompt` 字节级 100% 冻结**，动态态与文件变更全部走尾部 Delta + 顶栏实时 KV 遥测 |
| **长期定时巡检** | 心跳直接塞进主对话，几天撑爆上下文 | **三级唤醒漏斗**：0-Token 守门员 → 便宜模型一次性分诊（`NO_ACTION` 直接丢弃）→ 仅升级真问题给总管 |
| **记忆与项目理解** | 聊天记录一压缩就忘，或污染业务仓库 | `~/.dsh/autopilot` **双轨记忆**：`runtime/` 0 审批直写 + `long_term/` 审批入库与 **Git 审计回滚** + 内置记忆技能 |
| **定时与外部触发** | 看板待办与定时任务割裂，外部脚本难联动 | 新建任务统一融合 **分诊 / 立即 / 到期 / 周期（直连 `dsh-schedule`）**，支持 **`autopilot-push`** 一键接入 GPU / CI / Cron |

---

## 五大核心突破

### 01 · 原生融入的「双入口 + 隐身总管」，随时随地 `Alt+K`
不造第二套割裂的聊天壳——**Automatic 直接长在 DSH 原生体验之上**：
- **侧栏最前双入口**：顶部专属 **「总管助理」**（`order: -101`，100% 保留原生图片、附件、思考链与工具渲染，右栏自动停靠精简看板）与 **「看板」**（`order: -100`，带待处理红点角标）。
- **彻底隐身的后台领地**：总管及一次性后台会话（`autopilot-triage-*`、`autopilot-distill-*`）全部收口在 `~/.dsh/autopilot` 专属目录，**绝不占用家目录 `~`、绝不在你的业务仓库里生成垃圾文件**，并在侧栏自动隐藏重复会话行与内部工作区分组。
- **全局随口一丢**：在 DSH 任意界面按下 **`Alt+K`** 唤出极简捕获条，敲一句想法回车即走；删除、归档、推迟等高频操作全部配备 **5 秒 Undo 撤销条**。

---

### 02 · Hermes 级 5 列任务看板 × 融合自动化
把灵感、排期、执行、审批与周期巡检收进同一块极简工作台（全面对齐 DSH 原生 `--dsw-alias-*` 主题与单色细线 SVG 图标）：
- **5 列空列自动折叠**：`分诊 / 待完善` → `已排期 / 挂起` → `运行中` → `需要你处理 / 受阻` → `完成`，并且 `running` 永远由实时运行态投影，重启绝不出现“假运行中”。
- **一屏指挥 + 侧滑详情抽屉**：顶栏自带总管速派框、`BoardSwitcher` 工作区筛选、实时搜索与手动 **`立即巡检 (Nudge)`**；点开任意卡片滑出 **Side Drawer**——0-Token 编辑 Markdown 描述、分诊任务一键让总管 **细化 (Specify) / 拆解 (Decompose)**、直看最近对话尾流与绑定周期任务控制。
- **把自动化装进新建任务**：新建待办一次选定 **先放分诊 / 立即执行 / 到期执行（静默浮回看板或到点自动拉起 Worker）/ 重复执行（直连 DSH 原生 `dsh-schedule`）**；重复任务验收点 **「本次已阅」** 自动回落排期，等待下一轮触发。

---

### 03 · KV-Safe 压缩间前缀冻结 + 实时遥测仪表盘
很多 Agent 插件跑不长的隐形杀手，是 **每一步工具调用都在悄悄击穿 KV-Cache**。Automatic 用实测遥测把这件事做到极致：
- **100% 字节级冻结前缀**：在两次上下文压缩/重开之间，总管 `systemPrompt` 保持**绝对不变**——哪怕中途你修改了长期记忆或批准了新项目画像，也绝不中途改写系统前缀。
- **Append-Only 尾部双阈值同步**：所有运行态面板（`dispatch_state.md`、活跃区 `board.md`、活跃任务、记忆概览）与长期记忆文件变更 `[Memory File Diff]` 全部走消息尾部追加——按 **10 个真实用户轮 / 90 分钟** 双阈值或压缩事件刷全量 Snapshot，局部变化仅发紧凑 Hash Delta，无变更 **0 字节跳过**；原生侧栏直聊可通过 `autopilot_context_sync` 按需拉取。
- **看得见的缓存命中率**：顶栏常驻轻量 **KV 遥测徽标**（同步输出至 `GET /api/autopilot/telemetry` 与 `kv_telemetry.json`），实时观测 `systemPrompt` 求值次数、前缀变更归因与多厂商缓存命中率（兼容 DeepSeek / OpenAI / Anthropic 字段）。

---

### 04 · 三级唤醒漏斗 + 便宜模型一次性分诊，保 30 天主会话零噪声
常驻总管最珍贵的是**干净的长期上下文**。Automatic 把心跳和外部事件改造成三级漏斗：

1. **Level 1 · 确定性守门员（0 Token）**：处理看板推迟唤醒（0-Token 唤醒可穿透 `quietHours`）、运行中 Worker 忙碌保护、启动 5 秒补偿与一次性 `nextNudgeAt` 清空。
2. **Level 2 · 一次性分诊会话（Ephemeral Triage）**：确有到期或 `EventInbox` 外部事件时，先送入独立的一次性便宜模型会话（可自选 `triageModel`，仅授予只读查询工具 + `autopilot_triage_verdict`）。**80–90% 的 `NO_ACTION` 直接丢弃、0 条写入总管历史**，跑完即清。
3. **Level 3 · 常驻总管（Master）**：只接收真正需要跨区统筹或提醒你的精炼结论，把总管上下文寿命拉长数倍。

---

### 05 · File-First 双轨记忆 × Git 安全审计 × 内置 `autopilot-memory` 技能
参考 Magpie 的 File-First 哲学，让每一条记忆都落在可读可改的纯 `.md` 文件里——**透明、可控、零黑盒**：

- **权限边界绝对清晰**：
  - **系统 A · 运行态工作记忆（`runtime/`）**：Agent 推进任务时 **0 审批直写** `dispatch_state.md`、`board.md`、`scratchpad.md`、`plans/*.md`；其中 `board.md` 机械 YAML 头由 `tasks.json` 自动投影生成，彻底消灭双份真相源漂移。
  - **系统 B · 长期沉淀记忆（`long_term/`）**：个人偏好、总管风格、项目铁律、专题知识与每区 ≤300 tokens 的项目画像 **`profile.md`**，**仅经你在记忆中心审批或在线编辑后入库**，并自动生成 Git Commit；通过 `FileMemoCache`（stat + SHA-256）下一轮对话即时生效。
  - **宿主侧 Git 脏改动防线**：后台持续用 `git status` 巡检 `long_term/` 是否被绕过审批直接修改，一旦发现立刻弹出安全审计告警，支持 **查看 Diff / 一键回滚 / 确认提交**。
- **零 API Key 立即提炼 + 工作区一键画像**：在记忆中心选好 `memoryModel`，无需配置任何额外外部 API Key，点一下 **「立即提炼」** 即可拉起隐藏一次性提炼会话（`autopilot-distill-*`）梳理近期对话产出待审提案；点 **「生成/刷新画像」** 自动派发轻量 Worker 提炼项目 `profile.md`。
- **4 工具收敛 + 开箱即用内置技能**：记忆与同步接口精简为 4 个正交工具（`autopilot_context_sync`、`autopilot_memory_find`、`autopilot_runtime_write`、`autopilot_memory_propose`），全文读取直接复用 DSH 原生读文件/grep；随包内置并默认勾选 **[`autopilot-memory`](./skills/autopilot-memory/SKILL.md)** 标准技能（沉淀 `2-Action` 落盘、`3-Strike` 踩坑回流、`5 问重启自检` 与原生压缩前后自瘦身纪律），无需手动软链。

---

## 4 角色模型编排：好钢用在刀刃上

所有角色均可在看板 **「默认配置」** 抽屉或记忆中心顶栏实时切换，无需重启 DSH：

| 角色 | 配置项 | 职责定位 | 推荐选型策略 |
| :--- | :--- | :--- | :--- |
| **总管助理** | `masterModel` | 跨区统筹、自动选工作区、拆解复杂任务与直接对话 | 强规划 / 强推理旗舰模型 |
| **子任务 Worker** | `workerDefaultModel` | 在隔离工作区内自主编码、调研、执行与回报 | 主力编码模型（单个任务也可口头指定覆盖） |
| **巡检分诊** | `triageModel` | 一次性过滤心跳与外部 Inbox 事件，拦截 `NO_ACTION` | 低成本、高速度快速模型 |
| **记忆提炼与画像** | `memoryModel` | 驱动零 Key「立即提炼」与工作区 `profile.md` 提案生成 | 高性价比长文本总结模型 |

---

## 架构全景

```mermaid
flowchart TB
  User["用户入口<br/>侧栏「总管助理」 · 「看板」 · Alt+K 全局捕获"]

  subgraph Funnel["三级唤醒与路由引擎"]
    L1["L1 确定性守门员 (0 Token)<br/>Snooze · Deadline · 忙碌保护 · QuietHours"]
    L2["L2 一次性分诊会话 (triageModel)<br/>NO_ACTION 直接丢弃 · 0 噪声"]
    Master["L3 常驻总管 (autopilot-master)<br/>KV-Safe 冻结前缀 + 尾部双阈值 Delta"]
  end

  subgraph Workers["物理隔离工作区 (Hub-and-Spoke)"]
    W1["Workspace A Worker<br/>独立上下文 · 原生工具/MCP/Skills"]
    W2["Workspace B Worker<br/>autopilot_report 直推看板 (0 总管 Token)"]
  end

  subgraph Memory["~/.dsh/autopilot (File-First 双轨记忆)"]
    SysA["runtime/ (系统 A · 0 审批直写)<br/>dispatch_state · board 自动投影 · scratchpad"]
    Inbox["inbox/pending/ (旁路提案审阅区)<br/>零 Key 提炼 · 提案卡片 · 审批流"]
    SysB["long_term/ (系统 B · Git 版本审计)<br/>global/*.md · workspaces/*/profile & rules"]
  end

  User --> Master
  User -.->|"点击决策 / 补一句直达"| Workers
  L1 -->|"到期 / 外部事件"| L2
  L2 -->|"仅升级需行动项"| Master
  Master -->|"自动选区派单"| W1 & W2
  W1 & W2 -->|"看板直通 (SSE)"| User
  Master & W1 & W2 <-->|"FileMemoCache + 4 工具 + autopilot-memory 技能"| SysA
  Master & W1 & W2 -->|"autopilot_memory_propose"| Inbox
  Inbox -->|"用户审批 + Git Commit"| SysB
  SysB -.->|"压缩重基线 / 尾部 Diff"| Master
```

---

## 30 秒极速上手

需要 **Node.js `>= 22.19.0`**（推荐 Node 24）与 **DeepSeek Harness `>= 0.2.2-rc.5`**。仓库已附带预构建的双端产物（`lib/index.js` + `lib/client.js`），**克隆即装、零运行时依赖**。

### 1. 在 DSH 界面安装

1. 在 DeepSeek Harness 左侧栏打开 **插件**，点击 **添加插件**。
2. 粘贴下面的 npm 包名，点击 **安装**。如果中国大陆镜像源还查不到这个包，从 **安装源** 切到 **npm 官方源**。

   ```text
   @zhper-liang/dsh-autopilot
   ```

3. 安装后如有 **立即启用** 提示，点击启用。侧栏出现 **总管助理** 和 **看板** 后即可使用。如果 DSH 提示需要重启，重启当前实例。

也可以在同一个输入框粘贴 GitHub 仓库地址 `https://github.com/zhper-liang/automatic`。

<details>
<summary>终端安装（Web profile）</summary>

```sh
dsh plugin --profile web add @zhper-liang/dsh-autopilot --registry=https://registry.npmjs.org/
```

本地目录、离线包和开发安装见[部署与使用指南](./docs/GUIDE.md)。

</details>

### 2. 第一次打开这样用（4 步解锁完全体）

1. **点左侧栏「看板」→ 展开「默认配置」**：按需选好总管 / Worker / 巡检分诊 / 记忆 4 个角色模型（`autopilot-memory` 技能已默认勾选生效）。
2. **切到「记忆中心」→ 为常用仓库点「生成画像」**：自动派发轻量 Worker 读取项目文档并生成 ≤300 tokens 的 `profile.md` 提案，点击批准后总管立即“读懂你的项目”。
3. **随时按 `Alt+K` 或在看板顶部速派框丢一句话**：无需手选目录，总管自动匹配工作区、派发隔离 Worker 并将结果实时推回看板。
4. **点左侧栏「总管助理」**：享受原生对话体验 + 右侧自动停靠的精简看板，顶栏实时查看 KV-Cache 冻结稳定性与命中率。

### 3. 把外部世界接进你的 Autopilot（GPU / CI / Cron / Git Hook）

通过内置零依赖 CLI（安装包后可直接执行 `autopilot-push`，或在仓库内运行 `npm run push`）向总管投递任意外部事件或记忆候选：

```sh
# 离线直接写入 EventInbox（支持 dedupeKey 自动去重）
npm run push -- --title "GPU-2 训练结束" --body "exp-42 准确率 89.1%" --key "gpu2:exp42"

# 向运行中的 DSH HTTP 桥接实时投递并立即触发分诊
npm run push -- --url http://127.0.0.1:3000 --cookie "dsh_session=..." --title "PR #42 构建失败"

# 投递一条长期记忆提案到记忆中心待审区
npm run push -- --candidate "训练日志统一归档在 /data/logs" --layer project --project /path/to/your-project
```

---

## 硬核工程规格

| 指标 | 说明 |
| :--- | :--- |
| **外部运行时依赖** | **`0`**（纯 Node 内置模块 + 复用 DSH 壳 React & `--dsw-alias-*` 主题变量） |
| **分发包体积** | 仅 **16 个文件 / ~135 kB**（预编译纯 ESM `lib/index.js` + 浏览器包 `lib/client.js` + `skills/`） |
| **安全与隔离边界** | `/api/autopilot/*` 强制走 DSH 信任围栏；`long_term/` 独立 Git 仓审计回滚；`flock` + 原子写防并发损坏 |
| **热重载与稳定性** | 全面使用 Cordis 4 `ctx.effect` 清理生命周期；22 组自动化全链路单测（含 `node_modules` 脱离 `src/` 沙箱验证） |

<details>
<summary><strong>展开查看项目目录结构与本地开发命令</strong></summary>

```text
automatic/                            # 仓库目录（npm 包名: @zhper-liang/dsh-autopilot）
├── LICENSE                           # MIT 开源许可证
├── README.md                         # 中文首页（默认）
├── README.en.md                      # English Homepage
├── cordis.bundle.yml                 # DSH 插件清单补丁（默认配置）
├── cordis.patch.example.yml          # DSH profile 挂载配置模板
├── skills/
│   └── autopilot-memory/             # 内置默认勾选的双轨记忆与自压缩技能包
│       ├── SKILL.md                  # 主指令（4 工具、双轨分流、5 条纪律、原生压缩与自瘦身）
│       ├── examples.md               # 检索 / 落盘 / 提案 / 排错正反例对照
│       └── templates/                # dispatch_state / board / profile / scratchpad 标准模板
├── scripts/
│   ├── build-host.mjs                # esbuild 宿主端 ESM 打包脚本 -> lib/index.js
│   ├── build-client.mjs              # esbuild 浏览器包打包脚本 -> lib/client.js
│   └── autopilot-push.mjs            # 外部事件与记忆候选投递 CLI (autopilot-push / npm run push)
├── src/
│   ├── index.ts                      # Cordis 插件入口 apply(ctx, config)
│   ├── types.ts                      # 核心领域类型与最小 DSH 运行时接口契约
│   ├── router.ts                     # 主 / 子 / 分诊 / 提炼会话路由、5 列投影、board 自动同步与 SSE
│   ├── context-sync.ts               # Phase 1 KV-Safe 前缀冻结与双阈值尾部快照 / Delta 引擎
│   ├── telemetry.ts                  # Phase 0 KV 缓存命中率、前缀变更归因与分诊统计遥测
│   ├── triage.ts                     # Phase 2 一次性巡检分诊协调器与临时会话标识
│   ├── skills.ts                     # 内置 skills/* 自动发现、目录合并与提示词直注
│   ├── prompts.ts                    # 总管 / Worker / 分诊 / 提炼 / 画像提示词模板
│   ├── tools.ts                      # 4 精简记忆同步工具 + 任务 / 工作区 / 通知 / 分诊裁决工具
│   ├── heartbeat.ts                  # 确定性守门员引擎、推迟唤醒与 Nudge
│   ├── inbox.ts                      # EventInbox 持久队列、去重与顺序批量消费
│   ├── filememo.ts                   # Magpie 风格 FileMemoCache、原子写与文件锁
│   ├── dual-memory.ts                # long_term (Git 审计) / runtime (board 投影) / inbox 双轨存储与索引
│   ├── memory.ts                     # 双轨记忆管理、二合一 find、提案审批、整理去重与提炼
│   ├── store.ts                      # tasks / settings（默认勾选 autopilot-memory）原子存取
│   ├── bridge.ts                     # 同源 /api/autopilot/* HTTP + SSE + telemetry / audit / profile 路由
│   ├── notify.ts                     # Outbox 手机推送（Bark / ntfy / 飞书 / Generic）
│   └── client/                       # DSH 浏览器半身（React + DSH 原生主题 CSS 变量）
├── lib/
│   ├── index.js                      # build-host 产物（纯 ESM 宿主入口，兼容 node_modules 安装）
│   └── client.js                     # build-client 产物（window.__ModuleLoader__ 格式）
├── docs/                             # 完整产品需求、架构、记忆规范、部署指南与代码索引
└── test/
    ├── autopilot.test.ts             # 宿主端全链路、Phase 0–4、记忆模型与 HTTP/SSE 单测
    └── client-bundle.test.ts         # 浏览器包沙箱加载、node_modules 打包校验、看板助手与 CLI 单测
```

```sh
# 按锁文件安装开发依赖
npm ci

# 严格 TypeScript 类型检查
npm run typecheck

# 构建宿主端与浏览器端产物（lib/index.js + lib/client.js；npm pack/publish 会自动触发）
npm run build

# 运行全部 22 组自动化单元测试
npm test
```

</details>

---

## 文档与规范

| 文档 | 内容亮点 |
| :--- | :--- |
| [部署与使用指南 (GUIDE.md)](./docs/GUIDE.md) | 挂载方式、4 角色模型配置、KV 遥测排查、记忆中心工作流与 CLI 外部投递 |
| [产品需求 (PRD.md)](./docs/PRD.md) | Hub-and-Spoke 产品定位、Non-Goals 边界与 v0.3 → v0.5 完整演进 |
| [KV-Safe 与记忆技能规范 (MEMORY_SKILL_AND_KV.md)](./docs/MEMORY_SKILL_AND_KV.md) | Phase 0–4 实装细则：压缩间冻结、一次性分诊、项目 `profile.md`、4 工具与技能纪律 |
| [双轨记忆定稿 (MEMORY_CONTEXT.md)](./docs/MEMORY_CONTEXT.md) | `long_term/` × `runtime/` × `inbox/` 目录规范、权限矩阵与工程避坑 |
| [系统架构 (ARCHITECTURE.md)](./docs/ARCHITECTURE.md) | 双端分层架构、三级唤醒数据流、隐身内部会话与 Magpie / Hermes 模块边界 |
| [开发规范 (CONVENTIONS.md)](./docs/CONVENTIONS.md) | DSH `0.2.2-rc.5` 运行时铁律、并发安全约束与提交门禁 |
| [更新与发版指南 (RELEASE.md)](./docs/RELEASE.md) | GitHub Actions CI/CD 自动化发版、版本升级 5 步流、本机 DSH 更新与回滚排障 |
| [代码与模块索引 (INDEX.md)](./docs/INDEX.md) | 一分钟定位全部源码、技能包与运行时落盘目录 |

## 反馈与贡献

报告问题时请附上 DeepSeek Harness 和 Node.js 版本、复现步骤及相关报错。提交代码前，请在仓库根目录依次运行 `npm run typecheck`、`npm run build` 和 `npm test`。[提交 Issue](https://github.com/zhper-liang/automatic/issues)

---

<div align="center">

**Built for builders who refuse to babysit their AI agents.**

Released under the [MIT License](./LICENSE).

</div>
