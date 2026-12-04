# 更新、打包与 CI/CD 发版指南（`Automatic` / `@zhper-liang/dsh-autopilot`）

> 本指南面向插件维护者，说明如何通过 GitHub Actions CI/CD 自动化发布新版本到 **npm (`@zhper-liang/dsh-autopilot`)** 与 **GitHub Releases**，以及发版后如何升级本机 DeepSeek Harness (DSH) 并避开常见发布坑。

---

## 总览与发布流程图

```mermaid
flowchart LR
  Dev["本地修改 src/*"] --> Check["本地门禁: npm run check"]
  Check --> Bump["升级版本号并同步 lib/"]
  Bump --> CommitMain["提交到本地 main (隐私邮箱)"]
  CommitMain --> SyncPublic["cherry-pick 到 codex/public-main"]
  SyncPublic --> PushTag["推送 origin/main 与 vX.Y.Z Tag"]
  PushTag --> CI["CI / Release Workflow 自动检验"]
  CI --> Publish["自动 npm publish + GitHub Release"]
  Publish --> Upgrade["升级本机 DSH Web 并 Ctrl+Shift+R 强刷"]
```

仓库内置两条 GitHub Actions 工作流：
- **[.github/workflows/ci.yml](../.github/workflows/ci.yml)**：每次 `push` 到 `main` 或发起 PR 时，在 **Node 22 & Node 24** 双矩阵上自动执行 `typecheck`、`build`、`lib/index.js` / `lib/client.js` 一致性校验、`npm test` 与 `npm pack --dry-run`。
- **[.github/workflows/release.yml](../.github/workflows/release.yml)**：推送 `v*` Tag 时自动核对 Tag 与 `package.json` 版本一致、运行 `npm run check`、打包 `.tgz` 并在隔离 `node_modules`（无 `src/`）中执行 ESM + `client` + `autopilot-memory` 冒烟测试，随后自动发布至 npm 并附带 `.tgz` 产物创建 GitHub Release。同时支持在 GitHub Actions 页面通过 `workflow_dispatch` 勾选 `dry_run=true` 先跑演练而不实际发布。

---

## 1. 一次性配置 GitHub Actions 自动发版（推荐）

只需要在仓库首次启用时二选一配置一次，之后每次推送 `v*` Tag 即可全自动发版：

### 方案 A：npm Trusted Publishing（OIDC 免长期 Token，推荐）
1. 登录 npmjs.com，打开包 `@zhper-liang/dsh-autopilot` 的 **Settings → Trusted Publisher**。
2. 选择 **GitHub Actions**，填写：
   - **Organization / User**：`zhper-liang`
   - **Repository**：`automatic`
   - **Workflow filename**：`release.yml`
3. [.github/workflows/release.yml](../.github/workflows/release.yml) 已配置 `permissions: id-token: write` 与 `--provenance`，无需在 GitHub 存放长期密钥即可自动签名发布。

### 方案 B：GitHub Secret `NPM_TOKEN`
1. 在 npmjs.com 生成 **Granular Access Token**：授予 `@zhper-liang/dsh-autopilot` 的 **Read and write** 权限，并勾选 **Bypass 2FA for automation**（自动化发布）。
2. 打开 GitHub 仓库 **Settings → Secrets and variables → Actions → New repository secret**，新增名称为 `NPM_TOKEN` 的 Secret。
3. 工作流检测到 `NPM_TOKEN` 非空时会自动注入 `~/.npmrc` 认证；若未配置 `NPM_TOKEN`，则自动走方案 A 的 OIDC 通道。

> **演练发版流程**：在 GitHub → **Actions → Release → Run workflow**，保持 `dry_run: true` 点击运行，即可完整演练构建、打包与 `node_modules` 冒烟测试而不会推包。

---

## 2. 以后每次更新插件的标准 5 步操作

> **重要分支约定**：公开仓库的 `origin/main` 对应清理过早期历史的公开分支 **`codex/public-main`**。本地 `main` 保留了完整开发历史，**严禁直接 `git push origin main` 强推或直接 merge 到 `origin/main`**，请按以下第 4 步用 `cherry-pick` 同步公开提交。

### 第 1 步：本地修改并跑通全量门禁
修改 `src/`、`skills/` 或 `scripts/` 后，执行统一门禁命令（会自动跑 `tsc --noEmit`、重新打包 `lib/index.js` 与 `lib/client.js`、并跑完 22 组单测）：

```sh
npm run check
```

### 第 2 步：升级版本号并同步更新版本标记
1. 修改版本号（例如补丁升级 `0.5.1 → 0.5.2`，不自动打 tag 方便后续先校验）：
   ```sh
   npm version patch --no-git-tag-version
   ```
   （如是功能更新可用 `minor`，破坏性升级可用 `major`。）
2. 若在顶部徽章展示当前版本，顺手更新 [README.md](../README.md) 与 [README.en.md](../README.en.md) 中的版本徽章（如 `v0.5.2`）；若改动了模块或开发规范，同步检查 [INDEX.md](./INDEX.md) 与 [CONVENTIONS.md](./CONVENTIONS.md)。
3. 再次运行门禁确认产物与版本完全对齐：
   ```sh
   npm run check
   ```

### 第 3 步：提交到本地 `main`（使用 GitHub 隐私邮箱）
```sh
git add -A
GIT_AUTHOR_NAME="zhper-liang" \
GIT_AUTHOR_EMAIL="218716073+zhper-liang@users.noreply.github.com" \
GIT_COMMITTER_NAME="zhper-liang" \
GIT_COMMITTER_EMAIL="218716073+zhper-liang@users.noreply.github.com" \
git commit -m "chore(release): v0.5.2 <简述改动内容>"
```

### 第 4 步：同步公开分支 `codex/public-main` 并推送代码与 Tag
```sh
COMMIT_SHA=$(git rev-parse HEAD)
PKG_VER=$(node -p "require('./package.json').version")

git checkout codex/public-main
GIT_COMMITTER_NAME="zhper-liang" \
GIT_COMMITTER_EMAIL="218716073+zhper-liang@users.noreply.github.com" \
git cherry-pick "$COMMIT_SHA"

git push origin codex/public-main:main
git tag "v${PKG_VER}"
git push origin "v${PKG_VER}"
git checkout main
```

### 第 5 步：等待 CI/CD 自动发布（或手动兜底发布）
- 推送 `v*` Tag 后，GitHub Actions 中的 `Release` 工作流会自动执行测试、npm 发布与 GitHub Release 创建（附带离线 `.tgz` 包）。
- **如需本地手动兜底发布**（例如尚未配置 CI 密钥或需立即现场发包）：
  ```sh
  npm publish --access public --registry=https://registry.npmjs.org/
  ```
  执行后按终端提示点击浏览器 2FA 授权链接即可。注意 npm 新版本发布后通常需要 **1–3 分钟**异步完成全网元数据索引，才可在 `registry.npmjs.org` 查到新版本。

---

## 3. 发版后如何升级本机 DSH 插件

### 方式一：通过 DSH 或 pnpm 升级
- 在 DSH Web 界面 **插件** 页面点击更新，或在终端执行：
  ```sh
  # 若本机已安装 dsh CLI：
  dsh plugin --profile web add @zhper-liang/dsh-autopilot@latest --registry=https://registry.npmjs.org/

  # 或直接更新 web profile 依赖（适合无全局 dsh CLI 的环境）：
  pnpm --dir ~/.dsh/profiles/web add "@zhper-liang/dsh-autopilot@^0.5.2" --registry=https://registry.npmjs.org/
  ```

### 方式二：处理 `pnpm` 供应链新包拦截（`minimumReleaseAge`）
如果刚发完包几分钟内执行 `pnpm` 安装时遇到 `Lockfile failed supply-chain policy check` 或 `No matching version found`，将新版本号加入 `~/.dsh/profiles/web/pnpm-workspace.yaml` 的 `minimumReleaseAgeExclude` 列表后再装即可：

```yaml
minimumReleaseAgeExclude:
  - "@zhper-liang/dsh-autopilot@0.5.1"
  - "@zhper-liang/dsh-autopilot@0.5.2"
```

### 升级后必做的重启与一行核验
升级完成后 **重启 DSH Web 服务并强刷浏览器（`Ctrl+Shift+R`）**。可用下面命令快速核验本机已加载到最新版：

```sh
(cd ~/.dsh/profiles/web && node --input-type=module -e "
import fs from 'node:fs';
const pkg = JSON.parse(fs.readFileSync('node_modules/@zhper-liang/dsh-autopilot/package.json', 'utf8'));
const clientHead = fs.readFileSync('node_modules/@zhper-liang/dsh-autopilot/lib/client.js', 'utf8').split('\n').slice(0, 4).join('\n');
const mod = await import('@zhper-liang/dsh-autopilot');
const patch = fs.readFileSync('cordis.patch.yml', 'utf8');
console.log('pkg:', pkg.name, pkg.version);
console.log('host import OK:', mod.name, 'skills:', mod.listBundledSkills().map((s) => s.name));
console.log('client head:\n' + clientHead);
console.log('patch uses scoped name:', patch.includes('name: \"@zhper-liang/dsh-autopilot\"') || !patch.includes('id: dsh-autopilot'));
")
```

---

## 4. 高频踩坑与回滚速查表

| 问题现象 | 真实原因 | 预防 / 解决方式 |
| :--- | :--- | :--- |
| 安装成功但侧栏没有「总管助理」与「看板」 | `lib/client.js` 中的 `window.__ModuleLoader__.load({ id })` 与 `package.json` 的 `name` 不一致，DSH `dsh-client-modules` 拒载前端包 | [scripts/build-client.mjs](../scripts/build-client.mjs) 已改为自动读取 `package.json` 的 `name` 注入 `id` 与 `__DSH_PLUGIN_ID__`，且由单测强制拦截不一致 |
| 后端也不加载、接口 404 | `~/.dsh/profiles/web/cordis.patch.yml` 中残留旧的无 scope 覆盖 `name: dsh-autopilot` | 把该段 `name:` 改为 `"@zhper-liang/dsh-autopilot"`，或删除覆盖段改用默认 `cordis.bundle.yml` |
| 从 `node_modules` 启动报错 `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING` | Node 24 禁止直接执行 `node_modules` 内的 `.ts` 源码 | [package.json](../package.json) `main` / `exports["."]` 必须指向预构建的纯 ESM `./lib/index.js`（由 [scripts/build-host.mjs](../scripts/build-host.mjs) 生成），且每次改代码后必须提交更新后的 `lib/` |
| `npm publish` 提示 `"bin[autopilot-push]" ... was invalid and removed` | `bin` 路径带有前导 `./` | 保持 [package.json](../package.json) 中的 `"bin": { "autopilot-push": "scripts/autopilot-push.mjs" }`（无 `./`） |
| 刚发布的版本坏了需要紧急回滚 | 需要让用户默认拉回上一个稳定版本 | 在 npm 重新把 `latest` 标签指回上一版：`npm dist-tag add @zhper-liang/dsh-autopilot@<旧版本号> latest`；本机可通过 `pnpm --dir ~/.dsh/profiles/web add @zhper-liang/dsh-autopilot@<旧版本号>` 立刻降级 |
