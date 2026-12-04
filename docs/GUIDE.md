# 部署、配置与使用指南（dsh-autopilot v0.6）

> 本指南介绍如何把双端插件 `dsh-autopilot`（v0.6）挂载到 DeepSeek Harness (DSH `0.2.2-rc.5`)、使用 0-Token 记忆模板初始化、配置 4 角色模型与内置记忆技能、体验侧栏「总管助理 + 看板（自动化任务）」双入口与原生整合自动化视图，以及查看 KV-Cache 遥测与接入外部事件。

---

## 1. 环境要求与安装挂载（双端生效）

- **Node.js**：`>= 22.19.0`（推荐 Node 24；已预编译 `lib/index.js` 与 `lib/client.js`，安装运行零外部运行时依赖）
- **DeepSeek Harness (DSH)**：`>= 0.2.2-rc.5`

```sh
# 从 npm 安装
dsh plugin --profile web add @zhper-liang/dsh-autopilot --registry=https://registry.npmjs.org/

# 安装离线包（在克隆的仓库中运行 npm ci && npm pack 生成）
# dsh plugin --profile web add /path/to/zhper-liang-dsh-autopilot-0.6.0.tgz

# 从源码仓库克隆并本地挂载
git clone https://github.com/zhper-liang/automatic.git
cd automatic
# 仓库已附带预构建的 lib/index.js 与 lib/client.js；如修改了源码，先执行构建：
# npm install && npm run build
dsh plugin --profile web add "$(pwd)"
# 或本机软链开发：
# dsh plugin --profile web add "link:$(pwd)"
```

> 如需预设默认值，可在 `~/.dsh/profiles/web/cordis.patch.yml` 中按 `name: "@zhper-liang/dsh-autopilot"` 覆盖字段（注意 `defaultCwd: "~"` 必须加引号；可配置 `triageEnabled`、`triageModel`、`memoryModel`、`contextSync`、`masterCwd` 等，参考 [cordis.patch.example.yml](../cordis.patch.example.yml)）。绝大多数模型与开关选项也可直接在 **设置 → 自动挡** 实时切换，无需重启。

---

## 2. 日常交互与工作流（v0.6 实装）

1. **左侧栏双入口（「总管助理」+「看板（自动化任务）」）**：
   - **总管助理**（侧栏最前，`order: -101`）：一键直达 `autopilot-master` 原生对话界面（100% 保留图片、附件、思考与工具渲染），右侧栏首次打开自动停靠精简 **总管看板**。
   - **干净隐身的内部会话**：总管绑定在专属 `~/.dsh/autopilot` 目录下，且总管、一次性分诊（`autopilot-triage-*`）与一次性提炼（`autopilot-distill-*`）会话均自动在侧栏隐藏，不污染你的业务工作区；同时自动隐藏 DSH 侧栏重复的原生「自动化任务」入口。
   - **看板（自动化任务）**（侧栏第二位，`order: -100`，带待处理红点数字角标）：打开三视图全景工作台（**任务看板 / 自动化任务 / 记忆中心**），顶栏右侧提供实时 **KV 遥测徽标**、**总管对话**与分裂按钮 **`+ 新建 [▾]`**。
2. **原生「设置 → 自动挡」：4 角色模型、0-Token 初始化与项目画像**：
   - **4 角色模型自选**：总管助理（`masterModel`）、子任务默认（`workerDefaultModel`）、巡检分诊（`triageModel` + 开关）与记忆整理与画像（`memoryModel`），全部采用 DSH 原生卡片与自定义搜索下拉选择器，切换即刻生效无需重启。
   - **`autopilot-memory` 全局注册 + 单任务添加式技能**：`autopilot-memory` 自动注册进 DSH 全局 `/` 技能菜单并由独立开关控制总管/Worker 注入（默认开启）；单个任务需要的额外技能，可在新建弹窗或任务抽屉点击 **`+ 添加技能`** 按需搜索添加。
   - **一键初始化 (0 Token) 与工作区项目画像**：双轨权限边界说明与工作区画像管理已整合进设置页。点击 **「一键初始化 (0 Token)」** 即可幂等补齐 4 份全局文件 + 每工作区 4 份核心模板（`profile.md` / `rules.md` / `board.md` / `scratchpad.md`）并单次提交 Git，未填充模板不占用提示词 Token；随后按需点击 **「AI 生成画像」** 或 **「AI 填充缺失画像」** 派发轻量 Worker 产出 ≤300 tokens 的 `profile.md` 提案。
3. **任务看板 × 原生整合「自动化任务」视图**：
   - **任务看板**：顶栏提供总管速派框、工作区自定义下拉筛选、实时搜索与 **`立即巡检 (Nudge)`**；5 列空列自动折叠（`分诊 / 待完善 → 已排期 / 挂起 → 运行中 → 需要你处理 / 受阻 → 完成`）；未绑定看板的原生日程卡片带 `原生定时` 标识、可读规则与相对倒计时，点击即滑出详情抽屉。
   - **自动化任务视图**：1:1 融合 DSH 原生自动化页面——按 `已开启 / 已暂停 / 已结束 / 全部` 胶囊筛选、搜索、清理已结束（`清理已结束`）；点开任意条目滑出 **`ScheduleDetailDrawer`**，可查看/编辑规则（改名保留原复杂 `RRULE`、已绑定看板任务锁定目标会话防漂移）、分页查看 **任务运行记录** 并直达会话、或点击 **`纳入看板`** 一键转为带专属 Worker 的看板任务。
   - **统一新建弹窗 (`+ 新建`)**：支持 **立即执行 / 先放分诊 / 仅一次定时（精确按所选时区触发）/ 重复自动化（直连 `dsh-schedule`，月度 31 日自动跳过不存在日期）**，默认优先创建看板专属子会话，也可选择 `新建会话并复用`、`每次新建会话` 或 `发送给总管助理`。
4. **双轨记忆中心（统一筛选检索 + 隔离编辑器 + 懒加载 Git 回退 + 上下文预览）**：
   - **统一工具条**：单行提供轨道（全部 / 长期 B / 运行 A）与工作区下拉筛选 + 统一输入框——输入时实时过滤左侧 `.md` 树，按 Enter 或点 **「全文搜索」** 执行中英文双轨全文检索。
   - **在线编辑与安全防护**：左侧 `React.memo` 索引树 + 右侧独立状态 Markdown 编辑器，支持核心文件保护的重命名与删除；顶部自动检测 `long_term/` 绕过审批的脏改动并提供 **查看 Diff / 一键回滚 / 确认并 Commit**。
   - **按需 Git 历史与版本回退**：点击 **「Git 记录」** 懒加载提交历史，支持查看提交 Diff 与 **回退当前文件 / 回退整个长期库**（生成新回退提交）。
   - **提案审阅、整理去重与冻结上下文预览**：支持免 Key **「立即提炼」**（基于会话 JSONL 增量分批游标）、**「整理去重」** 体检报告、隔离会话 **「AI 智能整理提案」**（精确标题层级 `replace_section`）、已归档提案 **「放回待审」**，以及展开 **上下文注入预览** 查看总管 / Worker 实际冻结与动态区块。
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

# 运行全部 33 组后端、客户端挂载组件与打包加载单元测试
npm test

# 或一键执行全部门禁（typecheck + build + test）
npm run check
```
