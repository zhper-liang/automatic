# dsh-autopilot 文档索引

本目录只保留**人类读得下去、真正用得上**的文档，全部已对齐当前 **v0.5** 实际代码实现。

| 文档 | 给谁看 | 核心内容 |
| :--- | :--- | :--- |
| [PRD.md](./PRD.md) | 自己 / 导师 / 下一代接手者 | v0.5 产品定位、Hub-and-Spoke 协作形态、明确不做的事（Non-Goals）与 v0.3 → v0.5 演进总览 |
| [MEMORY_CONTEXT.md](./MEMORY_CONTEXT.md) | 架构师 / 后端与前端开发者 | **2026-12-03 基线定稿**：双轨记忆系统（`long_term/` + `runtime/` + `inbox/`）、权限矩阵、Magpie 复刻与 4 大工程避坑 |
| [MEMORY_SKILL_AND_KV.md](./MEMORY_SKILL_AND_KV.md) | 架构师 / 后端与 Skill 开发者 | **v0.5 实装规范**：Phase 0 KV 缓存埋点、压缩间 `systemPrompt` 冻结与双阈值尾部增量、一次性巡检分诊、项目 `profile.md` 与 `board.md` 单一真相源、4 工具收敛、内置 `autopilot-memory` 技能与自选 `memoryModel` 免 Key 提炼 |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | 开发者 / 二次改造者 | v0.5 双端分层架构、三级唤醒与分诊数据流、KV-Safe 上下文冻结与隐身内部会话边界 |
| [CONVENTIONS.md](./CONVENTIONS.md) | 开发者 / 维护者 | TypeScript 规范、DSH `0.2.2-rc.5` 运行时铁律、双轨记忆/KV 冻结/前端构建约定与提交门禁 |
| [GUIDE.md](./GUIDE.md) | 首次部署 / 日常维护者 | DSH 挂载配置、v0.5 侧栏双入口、4 模型自选、KV 遥测核验、记忆中心审计/画像/免 Key 提炼与 CLI 外部投递 |
| [RELEASE.md](./RELEASE.md) | 插件维护者 / 发布者 | GitHub Actions CI/CD 自动发版配置、版本升级与公开分支同步 5 步流程、本机升级与回滚排障 |
| [INDEX.md](./INDEX.md) | 接手者 / 检索速查 | 当前 v0.5 全部磁盘源码、技能包、文档索引与运行时落盘目录说明 |
