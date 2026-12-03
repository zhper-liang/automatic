# 部署、配置与使用指南（dsh-autopilot v0.5）

> 本指南介绍如何把双端插件 `dsh-autopilot`（v0.5）挂载到 DeepSeek Harness (DSH `0.2.2-rc.5`)、配置 4 角色模型与内置记忆技能、使用侧栏「总管助理 + 看板」双入口与双轨记忆中心，以及查看 KV-Cache 遥测与接入外部事件。

---

## 1. 环境要求与安装挂载（双端生效）

- **Node.js**：`>= 22.19.0`（推荐 Node 24；已预编译 `lib/index.js` 与 `lib/client.js`，安装运行零外部运行时依赖）
- **DeepSeek Harness (DSH)**：`>= 0.2.2-rc.5`

```sh
# 从 npm 安装
dsh plugin --profile web add @zhper-liang/dsh-autopilot

# 安装离线包（在克隆的仓库中运行 npm ci && npm pack 生成）
# dsh plugin --profile web add /path/to/zhper-liang-dsh-autopilot-0.5.0.tgz

# 从源码仓库克隆并本地挂载
git clone https://github.com/zhper-liang/automatic.git
cd automatic
# 仓库已附带预构建的 lib/index.js 与 lib/client.js；如修改了源码，先执行构建：
# npm install && npm run build
dsh plugin --profile web add "$(pwd)"
# 或本机软链开发：
# dsh plugin --profile web add "link:$(pwd)"
```

> 如需预设默认值，可在 `~/.dsh/profiles/web/cordis.patch.yml` 中按 `id: dsh-autopilot` 覆盖字段（注意 `defaultCwd: "~"` 必须加引号；可配置 `triageEnabled`、`triageModel`、`memoryModel`、`contextSync`、`masterCwd` 等，参考 [cordis.patch.example.yml](../cordis.patch.example.yml)）。绝大多数模型与技能选项也可直接在前端 UI 实时切换，无需重启。

---

## 2. 日常交互与工作流（v0.5 实装）

1. **左侧栏双入口（「总管助理」+「看板」）**：
   - **总管助理**（侧栏最前，`order: -101`）：一键直达 `autopilot-master` 原生对话界面（100% 保留图片、附件、思考与工具渲染），右侧栏首次打开自动停靠精简 **总管看板**。
   - **干净隐身的内部会话**：总管绑定在专属 `~/.dsh/autopilot` 目录下，且总管、一次性分诊（`autopilot-triage-*`）与一次性提炼（`autopilot-distill-*`）会话均自动在侧栏隐藏，不污染你的业务工作区。
   - **看板**（侧栏第二位，`order: -100`，带待处理红点数字角标）：打开全景工作台，顶栏提供 **任务看板 / 记忆中心** 切换与实时 **KV 遥测徽标**（悬停或展开可查看前缀冻结稳定性、求值次数与 Provider KV 命中率）。
2. **4 角色模型选择 + 默认勾选的内置记忆技能**：
   - 点击看板顶部 **默认配置** 抽屉，可按需分别配置 4 个角色模型：
     - **总管默认模型（`masterModel`）**：负责跨区统筹与直接对话（推荐使用较强推理/规划模型）；
     - **子任务默认模型（`workerDefaultModel`）**：各工作区 Worker 执行默认模型；
     - **巡检分诊模型（`triageModel` + 开关）**：心跳/事件先过便宜快速模型的一次性分诊会话，`NO_ACTION` 直接丢弃、不污染总管 30 天历史；
     - **记忆模型（`memoryModel`）**：用于「立即提炼」与「生成/刷新工作区项目画像」，**在记忆中心顶部也可直接切换**。
   - **内置 `autopilot-memory` 技能默认已勾选**：安装后自动出现在技能列表顶部并随总管/Worker 自动生效，无需手工向 DSH 软链即可跑通双轨记忆、压缩前后落盘与自瘦身纪律（如需关闭，可在默认配置中取消勾选）。
3. **任务看板与融合自动化**：
   - **顶部总管速派框**：在看板顶部直接对总管发一句话（自动结合已审批工作区 `profile.md` 与 `board.md` 匹配工作区并派发子会话）。
   - **5 列空列自动折叠**：`分诊 / 待完善 → 已排期 / 挂起 → 运行中 → 需要你处理 / 受阻 → 完成`。
   - **Hermes 对齐交互**：顶栏提供 **`BoardSwitcher`** 工作区切换、实时搜索与 **`立即巡检 (Nudge)`**；点击任意任务卡在右侧滑出 **Side Drawer 详情抽屉**，支持 0-Token 编辑、分诊一键请总管 **细化 (Specify) / 拆解 (Decompose)**、查看最近对话尾流与管理绑定周期调度。
   - **新建任务融合时间绑定**：点 `+ 新建任务` 统一选择 **先放分诊 / 立即执行 / 到期执行（静默浮回看板或到点拉起子会话）/ 重复执行（直连 DSH 原生 `dsh-schedule`）**；工作区默认「自动（由总管选择）」。重复待办确认结果点 **本次已阅** 后自动回落排期等待下一轮。
4. **双轨记忆中心（权限清晰 + 工作区画像 + 零 Key 提炼 + Git 审计）**：
   - **权限边界一目了然**：
     - **系统 A（`runtime/` 运行态工作记忆）**：Agent 推进任务时自动直写 `dispatch_state.md`、`board.md`、`scratchpad.md`、`plans/*.md`、`notes/*.md`，**无需你审批**；其中 `board.md` 机械头由看板任务自动同步；
     - **系统 B（`long_term/` 长期沉淀记忆）**：规则、偏好、项目画像与知识沉淀**才需要你审批**（或你直接在线编辑）。文件落盘后立即被 `FileMemoCache` 读到生效；Git 提交用于审计记录与一键撤回保护。
   - **工作区项目画像条**：记忆中心顶部按工作区列出是否已有 `profile.md`，点击 **「生成/刷新画像」** 即可派发轻量 Worker（走 `memoryModel`）读仓库文档并提交一份 ≤300 tokens 的提案卡片到待审区。
   - **零 API Key 立即提炼**：顶部可直接选择 **记忆模型** 并点击 **立即提炼**——如未配置外部 `memoryDistiller` HTTP 端点，插件自动拉起绑定 `memoryModel` 的一次性隔离会话提炼近期对话并产出提案卡片到 `inbox/pending/`。
   - **`long_term/` 宿主脏改动告警**：若检测到 `long_term/` 存在未经审批流 commit 的磁盘修改（如外部编辑器或原生写文件工具改动），记忆中心顶部自动弹出告警条，支持一键 **「确认提交（保留并入库审计）」** 或 **「丢弃回滚（`git checkout` 还原）」**。
   - **`.md` 文件索引树与在线编辑器**：支持按双轨树浏览并直接编辑 `.md`、一键复制绝对路径、查看 `long_term/` Git 历史，以及下方审批 `inbox/pending/` 提案卡片（可改目标路径/章节/写入方式、展开原文依据、批准或丢弃）。
5. **全局随口一丢**：
   - 在 DSH 任意会话或界面按 **`Alt+K`** 呼出单行捕获浮层，回车直接投递给总管；按 `Esc` 依次关闭浮层 / 新建弹窗 / 侧滑详情抽屉。

---

## 3. 查看 KV-Cache 遥测与排查前缀稳定性

除了工作台顶栏的实时 KV 徽标，你也可以随时从本地文件或 HTTP 接口查看详细的 `systemPrompt` 求值与 KV 命中统计：

```sh
# 1) 直接查看磁盘遥测快照（关注 staticMutations / dynamicMutations 与 cacheHitRate）
cat ~/.dsh/autopilot/runtime/orchestrator/kv_telemetry.json

# 2) 或通过运行中的 DSH 同源接口查看实时摘要（附带鉴权 Cookie）
curl -s http://127.0.0.1:3000/api/autopilot/telemetry -H "Cookie: dsh_session=..."
```

正常长期运行状态下（两次原生压缩之间），`summary.staticMutations` 与 `summary.dynamicMutations` 均应稳定保持极低/接近 `0`（仅在冷启动或发生原生压缩重编基线时递增 1 次）。

---

## 4. 外部事件与 CLI 投递入口

脚本 [scripts/autopilot-push.mjs](../scripts/autopilot-push.mjs)（仓库内 `npm run push`，或安装包后通过 `autopilot-push` 命令）支持从 shell、Git Hook、Slurm/GPU 监控或 Cron 向 `dsh-autopilot` 投递外部事件或记忆候选：

```sh
# 方式 1：本地直接写入 inbox.json（适合离线或与本机 DSH 共用状态目录）
npm run push -- --title "GPU-2 训练结束" --body "exp-42 准确率 89.1%" --key "gpu2:exp42"

# 方式 2：向运行中的 DSH HTTP 桥接立即投递并触发分诊/唤醒（需传已鉴权 Cookie 时附带 --cookie）
npm run push -- --url http://127.0.0.1:3000 --cookie "dsh_session=..." --title "PR #42 构建失败"

# 方式 3：投递一条记忆提案到记忆中心待审区
npm run push -- --candidate "gpu-2 的训练日志目录固定在 /data/logs" --layer project --project /path/to/your-project
```

---

## 5. 开发与自检命令

```sh
# 严格 TypeScript 类型检查
npm run typecheck

# 重新构建宿主端与浏览器端产物（输出 lib/index.js 与 lib/client.js）
npm run build

# 运行全部 22 组后端、客户端包与打包加载单元测试
npm test
```
