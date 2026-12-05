# 系统架构设计 — dsh-autopilot

> `dsh-autopilot` 是 DeepSeek Harness (DSH `>= 0.2.2-rc.5`) 的双端 Cordis 插件（纯 Node ESM 宿主 + DSH 浏览器模块，零运行时依赖）。本文仅记录架构边界、Non-Goals 与关键工程取舍；源码细节以 `src/` 为准。

---

## 1. 核心拓扑：Hub-and-Spoke × 三级唤醒漏斗

```mermaid
flowchart LR
  U["用户入口<br/>总管助理 / 看板(自动化任务) / Alt+K"]
  L1["L1 确定性守门员 (0 Token)<br/>Snooze / Deadline / 忙碌保护 / QuietHours"]
  L2["L2 一次性分诊 (autopilot-triage-*)<br/>便宜模型 · NO_ACTION 丢弃"]
  M["L3 常驻总管 (autopilot-master)<br/>压缩间冻结前缀 + 尾部 Delta"]
  W["隔离工作区 Worker<br/>独立上下文 · 原生工具/MCP"]
  K["共享看板 (HTTP + SSE)"]

  U --> M
  L1 -->|到期 / Inbox 事件| L2
  L2 -->|仅 ESCALATE 摘要| M
  M -->|自动选区派单| W
  W -->|autopilot_report 直通| K
  K -.->|点击决策 / 补一句| W
```

- **默认看板直通（0 总管 Token）**：Worker 完成或受阻后通过 `autopilot_report` 直接推送至看板「需要你处理 / 受阻」，用户交互直达原 Worker（`wakeMasterOnWorkerDone: false`）。
- **三级漏斗保护主会话**：80–90% 常规巡检 `NO_ACTION` 在一次性分诊会话中被便宜模型消化并立即销毁，零写入 `autopilot-master` 历史；分诊异常时自动回退直达总管不丢事件。
- **隐身后台领地**：总管与所有一次性内部会话（`autopilot-triage-*`、`autopilot-distill-*`、`autopilot-consolidate-*`）绑定至 `~/.dsh/autopilot`，从侧栏会话列表、用户工作区清单、`nativePending` 与二次蒸馏中彻底隔离。

---

## 2. 明确不做的事（Non-Goals）

1. **不重写聊天主界面与工具白名单**：100% 复用 DSH 原生会话、附件/图片渲染、`pendingInteraction`、原生读文件/grep 与已安装 MCP / Skills。
2. **不另起第二套周期调度引擎**：周期与定时任务直接融合对接 DSH 原生 `dsh-schedule`（支持采纳为看板任务、查看运行历史与清理已结束）。
3. **不做黑盒向量库或自造压缩算法**：坚持 File-First 纯文本 Markdown / JSONL；配合 DSH 原生压缩而非替代它。当 `long_term/` 超过数百篇且关键词检索出现跨同义词漏召回时，仅外挂可随时重建的派生本地索引（如 SQLite FTS5）。
4. **不污染业务代码仓库**：所有状态、运行态笔记与记忆均落盘在 `~/.dsh/autopilot/`，绝不在业务项目根目录创建 `task_plan.md` 等规划文件。

---

## 3. 关键工程不变量与实测依据

### 3.1 KV-Safe 压缩间前缀冻结（Phase 0 实测驱动）
- **实测依据**：真机遥测（`src/telemetry.ts`）证实 DSH 在单次 Run 的每步 tool call 都会重新求值 `systemPrompt.section.text()`（改造前 6 轮实测 `maxEvalsPerRun: 5`、`promptMutations: 13/14`）。只要 `systemPrompt` 变动 1 字节，整段历史 KV-Cache 即全部失效。
- **设计方案**（`src/context-sync.ts`）：两次原生压缩或会话重开之间，总管 `systemPrompt` 保持 **100% 字节级冻结**；运行态面板（`dispatch_state.md`、活跃 `board.md`、任务清单）与中场长期记忆文件改动一律以 `[Memory File Diff]` / Full Snapshot / Hash Delta 形式追加至消息尾部（默认每 `10` 个真实用户轮或 `90` 分钟及压缩后发全量，无变化 0 字节跳过）。

### 3.2 双轨文件记忆与安全防线
- **系统 A（`runtime/` · 0 审批直写）**：`dispatch_state.md`、`board.md`、`scratchpad.md`、`plans/*.md`、`sessions/*.jsonl`（Append-only 无损真相源，按完整 Turn 推进提炼游标）。其中 `board.md` 的 YAML 机械头完全由 `tasks.json` 与实时运行态自动投影（单一真相源），Agent 仅写叙述正文。
- **系统 B（`long_term/` · 审批入库 + Git 审计）**：仅人工编辑或 `inbox/pending/` 审批后写入并自动提交 Git（提交失败自动回滚防重复追加；无 Git 环境优雅降级）。因 DSH 具备原生写文件工具，`autopilot_runtime_write` 拒绝写 `long_term/` 仅为软护栏，真正防线是宿主侧 `git status` 脏改动审计告警与一键回滚。
- **4 工具收敛 + 内置技能**：记忆与同步接口收敛为 4 个正交工具（`autopilot_context_sync`、`autopilot_memory_find`、`autopilot_runtime_write`、`autopilot_memory_propose`），全文读取复用 DSH 原生读文件/grep；随包内置 [skills/autopilot-memory/SKILL.md](../skills/autopilot-memory/SKILL.md) 并注册至 DSH 全局技能表。

### 3.3 实时运行态投影与性能边界
- **运行态不落盘**：`running` 永远由 DSH 实时 `agent.status === 'running'` 投影，不写入 `tasks.json` 或 `board.md`。
- **低开销冷启动**：客户端冷启动仅发一次 `/api/autopilot/snapshot`，后端走 O(1) `getMasterTelemetrySummary()`（不复制 `master.session.snapshotEvents()`）；`agent/status` 仅对托管会话广播 SSE；次级视图（`/catalog`、`/schedules`、`/memory/*`、Git 历史）全部按需懒加载。
- **鸭子类型边界**：DSH 宿主与浏览器 UI Slot 依赖收敛在 [src/types.ts](../src/types.ts) 与 [src/client/types.ts](../src/client/types.ts)，所有插件卸载统一走 Cordis 4 `ctx.effect`。
