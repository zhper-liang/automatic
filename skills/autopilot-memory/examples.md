# autopilot-memory 正反例对照手册

## 1. 索引优先 + 原生按量读（30 天长周期检索）

### ✅ 好的做法
1. 先调用 `autopilot_memory_find({ track: "long_term", workspaceId: "/home/user/code/dsh-autopilot" })`（不传 `query`），看到目录中有 `long_term/workspaces/dsh-autopilot-xxxx/knowledge/caching.md` 且 `headings: ["缓存策略", "冷热路径"]`；
2. 或传关键词 `autopilot_memory_find({ query: "Prompt Caching 溢价", track: "all" })` 拿到 `absPath` 与 `matchedHeading`；
3. 再用宿主原生读文件工具仅读取该 `absPath` 中目标章节对应行区间。

### ❌ 糟糕的做法
- 不查目录直接凭模糊记忆回答 2 周前的项目约定；
- 或一口气把十几个历史 `.md` 文件全文全部读进上下文把窗口撑爆。

---

## 2. 系统 A `board.md` 更新（单一真相源）

### ✅ 好的做法
Worker 只写叙述节，调用：
```json
{
  "path": "board.md",
  "mode": "overwrite",
  "content": "## 当前目标\n完成 KV 冻结改造并通过 15 组单测。\n\n## 已验证进展\n- 新增 src/context-sync.ts，npm test 15/15 通过。\n\n## 下一步\n推进 Phase 2 巡检分诊。\n\n## 阻塞与关键约束\n暂无。"
}
```
宿主会自动从 `tasks.json` 投影最新 YAML 机械头（`status / priority / waiting_on / active_sessions / task_counts`）并加锁原子写入。

### ❌ 糟糕的做法
- 手工拼写 `status: running` / `active_sessions` 与 `tasks.json` 打架；
- 每次都用 `mode: "append"` 把 `board.md` 写成几百行流水账；
- 在业务仓库根目录新建 `task_plan.md` 污染用户 Git。

---

## 3. 系统 B 长期记忆提案（`autopilot_memory_propose`）

### ✅ 好的做法（原子、有目标、有依据、防重复）
先用 `autopilot_memory_find({ query: "Cordis dispose", track: "long_term" })` 确认无重复后调用：
```json
{
  "content": "DSH Cordis 4 无 dispose 事件，插件资源清理必须通过 ctx.effect(() => () => dispose()) 注册，否则热重载会泄漏定时器与监听器。",
  "suggestedTarget": "rules.md",
  "suggestedSection": "## DSH 运行时铁律",
  "action": "append",
  "evidence": "2026-12-03 真机排查热重载重复注册路由，实测 Cordis 4 仅触发 ctx.effect 清理回调。"
}
```
随后如实告知用户：“已提交一条长期规范提案至记忆中心待审阅，确认入库后将长期生效。”

### ❌ 糟糕的做法
- 提案内容为临时流水账：`"今天修了一个测试失败的 bug"`；
- 不附 `evidence`，不指定 `suggestedTarget`，导致用户审阅时不知来龙去脉；
- 试图用原生写文件工具直接改 `~/.dsh/autopilot/long_term/global/user_profile.md`（会触发记忆中心 `git status` 安全审计告警）；
- 提案刚提交就宣称“我已经永久记住了这条规则”。

---

## 4. 3-Strike 排错与压缩前落盘

### ✅ 好的做法
1. 第 1 次测试失败：定位根因并记入 `scratchpad.md` 错误表第 1 行；
2. 第 2 次换不同方案失败：记录第 2 行，绝不原样重跑第 1 次失败命令；
3. 第 3 次重审假设仍受阻：记录第 3 行后，先更新 `board.md` 通过 5 问自检，再调 `autopilot_report({ status: "blocked", summary: "已尝试 3 种方案仍受阻于权限策略", options: ["放开本地端口", "改用 Mock 跳过"] })`；
4. 若对话已很长准备收尾或切换大主题：主管先 `autopilot_runtime_write(path: "dispatch_state.md", mode: "overwrite")` 刷稳当前跨区态势，再放心交给 DSH 原生压缩；压缩后若缺细节则调 `autopilot_context_sync({ forceFull: true })` 恢复。

### ❌ 糟糕的做法
- 同一条报错命令原地重试 5 次烧光上下文；
- 上下文刚被压缩就靠猜填补先前任务 ID 或文件路径，而不调 `autopilot_context_sync(forceFull: true)` 或 `autopilot_memory_find`。
