# 部署、配置与使用指南（dsh-autopilot）

> 本指南提供安装挂载、`cordis.patch.yml` 覆盖配置、KV-Cache 遥测核验、外部 CLI 投递与本地开发自检命令。功能全景见 [README.md](../README.md)。

---

## 1. 环境要求与安装挂载（双端生效）

- **Node.js**：`>= 22.19.0`（推荐 Node 24；已预编译 `lib/index.js` 与 `lib/client.js`，零外部运行时依赖）
- **DeepSeek Harness (DSH)**：`>= 0.2.2-rc.5`

```sh
# 1) 从 npm 安装
dsh plugin --profile web add @zhper-liang/dsh-autopilot --registry=https://registry.npmjs.org/

# 2) 安装离线包（在克隆的仓库中运行 npm ci && npm pack 生成）
# dsh plugin --profile web add /path/to/zhper-liang-dsh-autopilot-0.6.0.tgz

# 3) 从源码仓库克隆并本地挂载
git clone https://github.com/zhper-liang/automatic.git
cd automatic
# 仓库已附带预构建的 lib/index.js 与 lib/client.js；如修改了源码，先执行：
# npm install && npm run build
dsh plugin --profile web add "$(pwd)"
# 或本机软链开发：
# dsh plugin --profile web add "link:$(pwd)"
```

> 如需预设默认值，可在 `~/.dsh/profiles/web/cordis.patch.yml` 中按 `name: "@zhper-liang/dsh-autopilot"` 覆盖字段（注意 `defaultCwd: "~"` 必须加引号；参考 [cordis.patch.example.yml](../cordis.patch.example.yml)）。4 角色模型、`autopilot-memory` 开关、0-Token 初始化与工作区画像也可直接在 **设置 → 自动挡** 实时切换，无需重启。

---

## 2. 查看 KV-Cache 遥测与排查前缀稳定性

除了工作台顶栏的实时 KV 徽标，也可以随时从本地文件或同源 HTTP 接口查看详细的 `systemPrompt` 求值与 KV 命中统计：

```sh
# 1) 查看磁盘遥测快照（关注 staticMutations / dynamicMutations 与 cacheHitRate）
cat ~/.dsh/autopilot/runtime/orchestrator/kv_telemetry.json

# 2) 通过运行中的 DSH 同源接口查看实时摘要（附带鉴权 Cookie）
curl -s http://127.0.0.1:3000/api/autopilot/telemetry -H "Cookie: dsh_session=..."
```

正常长期运行状态下（两次原生压缩之间），`summary.staticMutations` 与 `summary.dynamicMutations` 均应接近 `0`（仅在冷启动或发生原生压缩重编基线时递增 1 次）。

---

## 3. 外部事件与 CLI 投递入口

脚本 [scripts/autopilot-push.mjs](../scripts/autopilot-push.mjs)（仓库内 `npm run push`，安装包后为 `autopilot-push`）支持从 shell、Git Hook、Slurm/GPU 监控或 Cron 向 `dsh-autopilot` 投递外部事件或记忆提案：

```sh
# 方式 1：本地直接写入 inbox.json（适合离线或与本机 DSH 共用状态目录）
npm run push -- --title "GPU-2 训练结束" --body "exp-42 准确率 89.1%" --key "gpu2:exp42"

# 方式 2：向运行中的 DSH HTTP 桥接立即投递并触发分诊/唤醒（需附带鉴权 Cookie）
npm run push -- --url http://127.0.0.1:3000 --cookie "dsh_session=..." --title "PR #42 构建失败"

# 方式 3：投递一条记忆提案到记忆中心待审区
npm run push -- --candidate "gpu-2 的训练日志目录固定在 /data/logs" --layer project --project /path/to/your-project
```

---

## 4. 开发与自检命令

```sh
# 严格 TypeScript 类型检查
npm run typecheck

# 架构不变量与文档链接检查
npm run lint

# 重新构建宿主端与浏览器端产物（输出 lib/index.js 与 lib/client.js）
npm run build

# 运行全部后端、客户端挂载组件与不变量单测
npm test

# 一键执行全部门禁（typecheck + lint + build + test）
npm run check
```
