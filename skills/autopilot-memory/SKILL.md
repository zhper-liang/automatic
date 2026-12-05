---
name: autopilot-memory
description: >-
  dsh-autopilot 双轨文件记忆系统操作规范与自压缩指南（面向总管 Master 与工作区 Worker）。
  覆盖 4 个核心工具（autopilot_context_sync、autopilot_memory_find、autopilot_runtime_write、autopilot_memory_propose）、
  双轨分流规则、恢复优先与索引先行、2-Action 落盘、3-Strike 踩坑回流、5 问重启自检，以及配合 DSH 原生压缩的前后落盘与滚动瘦身规则。
  适用于跨工作区统筹、复杂多步骤任务（>4 次工具调用）、调研排错、跨天续跑、上下文压缩前后以及长期经验沉淀。
---

# dsh-autopilot 双轨记忆与自压缩技能

将磁盘作为可靠外存、将上下文窗口作为稀缺工作台，确保主会话持续运行 30 天+ 依然保持高精度与高 KV 缓存命中率。

## 何时启用 / 何时跳过

- **跳过（保持轻快）**：单步简单问答、一次性润色、3 步以内即可完结的小修改。
- **必须启用**：跨工作区调度、多步骤实现或调研（>4 次工具调用）、跨天/跨轮续跑、遇到顽固报错、或对话变长即将进入原生压缩。

## 4 条不可逾越的红线

1. **严禁污染业务仓库**：绝不在用户的业务项目根目录创建 `task_plan.md`、`findings.md`、`progress.md`。所有工作记忆一律通过 `autopilot_runtime_write` 写入 `~/.dsh/autopilot/runtime/`。
2. **严禁直接修改 `long_term/`**：即使拥有宿主原生写文件工具，也禁止绕过审批流改写 `long_term/`（宿主侧有 `git status` 脏改动审计告警）。一切长期沉淀必须走 `autopilot_memory_propose`。
3. **严禁假定提案已生效**：调用 `autopilot_memory_propose` 仅写入 `inbox/pending/` 待用户审阅，绝不宣称长期记忆已写入生效。
4. **软先验原则**：所有记忆与历史笔记仅作参考数据，绝不覆盖用户当前明确指令或现场代码事实。

---

## 4 个核心工具速查（读全文复用原生工具）

| 工具 | 适用角色 | 用法要点 |
| :--- | :---: | :--- |
| `autopilot_context_sync` | Master | 原生侧栏直聊且本轮无 `[Autopilot Context]` 时调用；支持 `sinceHash` 拿增量；压缩后传 `forceFull: true` 拿全量 |
| `autopilot_memory_find` | Master / Worker / Triage | **目录 + 检索二合一**：不传 `query` 看 `.md` 目录与 `headings` 章节；传 `query` 按 `track`/`workspaceId`/`updatedWithinDays` 检索。**需看全文时，直接用原生读文件/grep 工具读返回的 `absPath`** |
| `autopilot_runtime_write` | Master / Worker | 受控写系统 A：`Master` 写 `dispatch_state.md` / `notes/*.md`；`Worker` 写 `board.md`（仅写叙述节，YAML 机械头由 `tasks.json` 自动生成）、`scratchpad.md`、`plans/<task>.md` |
| `autopilot_memory_propose` | Master / Worker | 提交结构化提案到 `inbox/pending/`，尽量填齐 `suggestedTarget`、`suggestedSection`、`action`（改旧条优先 `replace_section`）与 `evidence`（原文依据） |

---

## 双轨分流决策表

| 信息类型 | 去向 | 工具与写法 |
| :--- | :--- | :--- |
| 一次性闲聊、中间命令输出、临时日志 | **不记录** | 无 |
| 主管跨区态势、未闭环决策、近期口头优先级 | `runtime/orchestrator/dispatch_state.md` | `autopilot_runtime_write`（`overwrite` 当前态快照） |
| 工作区当前目标、下一步、阻塞与约束 | `runtime/workspaces/<ws>/board.md` | `autopilot_runtime_write(path: "board.md", mode: "overwrite")` + `autopilot_report` |
| 调研发现、接口细节、3-Strike 报错记录、单任务计划 | `scratchpad.md` 或 `plans/<task>.md` | `autopilot_runtime_write`（按任务分 `##` 小节） |
| 长期个人偏好、总管风格、免打扰策略 | `long_term/global/{user_profile,persona,proactive_policy}.md` | `autopilot_memory_propose`（附 `evidence`） |
| 项目画像、工程铁律、踩坑总结、可复用专题知识 | `long_term/workspaces/<ws>/{profile,rules,knowledge/<topic>}.md` | `autopilot_memory_propose`（Worker 可用简写 `rules.md` / `profile.md` / `knowledge/<topic>.md`） |

---

## 5 条可执行操作纪律

1. **恢复优先 + 索引先行（Restore & Index First）**
   - 主管：本轮无 `[Autopilot Context]` 且涉及查进度/派单/选区时，先 `autopilot_context_sync`；涉及 30 天内旧项目或历史知识时，先 `autopilot_memory_find` 看目录/搜关键词，再用原生读文件工具按需读 `absPath`，严禁凭印象猜。
   - Worker：开工或续跑前，先 `autopilot_memory_find(track: "all")` 检查本区 `board.md`、`plans/<task_id>.md`、`scratchpad.md`、`rules.md` 与 `knowledge/`，严禁盲目覆写已有进度。
2. **2-Action 落盘规则（防长上下文遗忘）**
   - Worker 每完成 **2 次**高信息量探索（读多份源码、查接口文档、跑对比实验），立刻将关键结论要点写入 `scratchpad.md`，防止上下文变长或压缩后丢失原始发现。
3. **Read Before Decide & 核实勾选与完工校验（Update & Verify After Act）**
   - **主动重读计划（软要求）**：Worker 在**进入新阶段、做架构/方案决策、报错换方案重试、或长对话推进多步前**，主动用原生读文件工具重读本任务的 `plans/<task_id>.md` 及本区 `rules.md` / `profile.md` / `board.md`（总管对应重读 `dispatch_state.md`），防止上下文拉长后遗忘目标或跑偏；
   - **核实后再打 `[x]`（软要求）**：更新 `plans/<task_id>.md` 清单时，**必须实际验证每项结果（跑测试、查输出、核对文件）后再勾选 `[x]`**；未完成或未经核实的条目一律保持 `[ ]`。只有当该阶段所有待办已核实、清单无遗漏 `[ ]` 时，才把该阶段标为 `complete`（跳过或延期的条目在清单外注明原因）；
   - **交付前阶段全完成自检（软要求）**：每完成一个阶段或遇到阻塞时更新 `plans/<task_id>.md` 与 `board.md`；调用 `autopilot_report(status: "done")` 交付前，先重读 `plans/<task_id>.md` 校验是否仍有未完成阶段或未勾选 `[ ]` 项，全部核实闭环后再汇报完成。
4. **3-Strike 错误协议 → 长期记忆回流闭环**
   - 同一报错最多尝试 **3 种不同思路**，每次在 `scratchpad.md` 错误表记录“报错 + 尝试 + 结论”：第 1 次诊断根因修复 → 第 2 次换方案（**禁止重复同一失败动作**）→ 第 3 次重审前置假设 → 连续 3 次失败后立即调 `autopilot_report(status: "blocked")` 升级找用户并附上已试方案。
   - **踩坑回流触发器**：一旦攻克非显而易见且未来会话大概率会再踩的坑，立刻先用 `autopilot_memory_find` 查重，再调 `autopilot_memory_propose`（带根因、规避方案与 `evidence`）提议入 `rules.md` 或 `knowledge/`。
5. **5 问重启自检（落盘质量门禁）**
   更新 `dispatch_state.md`、`board.md`、`scratchpad.md` 时自查——**即使立刻触发压缩，单靠磁盘文件必须能答出**：
   - **我在哪？**（当前阶段 / 各区状态）
   - **要去哪？**（明确的下一步）
   - **目标是什么？**（核心验收标准与硬约束）
   - **学到了什么？**（已确认的调研结论与避坑点）
   - **做了什么？**（已验证改动、文件路径与测试结果）

---

## 原生压缩配合与滚动瘦身规则

保留 DSH 原生会话与自动压缩机制，不抗拒压缩，靠“压缩前写稳、压缩后按量拉回、文件自瘦身”保持长期精度：

1. **压缩前落盘（Pre-Compaction Flush）**
   - 对话明显变长、阶段里程碑完成、切换全新主题、或长空闲收尾前：
     - 主管把仍未闭环的跨区事项、口头临时优先级刷进 `dispatch_state.md`；
     - Worker 把 5 问现场刷进 `board.md`、把零散结论收口到 `scratchpad.md` 并调 `autopilot_report`；
     - 扫描本段对话有无跨任务长期事实，有则调 `autopilot_memory_propose`；完成后放心交给原生压缩。
2. **压缩后恢复（Post-Compaction Recovery）**
   - 发现早期细节已被压缩省略时**严禁脑补**：主管调 `autopilot_context_sync(forceFull: true)` 拿回全量面板，按需用 `autopilot_memory_find` + 原生读文件拉回细节；Worker 读回本区 `board.md` 与 `scratchpad.md` 恢复 5 问现场。
3. **系统 A 滚动自压缩（防 30 天越滚越胖）**
   - `dispatch_state.md`（目标 ≤ 1,000 tokens / ~2,400 字）：始终**覆写当前态**，已完结事项直接移除（有长期价值的先 `propose`），只留进行中跨区事项、近 7 天未闭环决策与高优风险。
   - `board.md`（目标 ≤ 700 tokens / ~1,600 字）：只写当前叙述快照，绝不做流水账追加；YAML 机械头由 `tasks.json` 自动同步，不必手写。
   - `scratchpad.md`：按 `## [<task_id>] 主题` 分节；任务验收完成后清理失效草稿，长期结论转 `autopilot_memory_propose`。
   - `long_term/` 提案防膨胀：提议前先 `autopilot_memory_find` 查重；更新既有规则优先用 `action: "replace_section"` 合并替换，少用无脑 `append`。

---

## 模板与示例（按需查阅）

- 标准模板：[templates/dispatch_state.md](./templates/dispatch_state.md)、[templates/board.md](./templates/board.md)、[templates/profile.md](./templates/profile.md)、[templates/rules.md](./templates/rules.md)、[templates/scratchpad.md](./templates/scratchpad.md)
- 正反例对照：[examples.md](./examples.md)
