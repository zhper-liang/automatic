# Changelog

All notable changes to **Automatic** (`@zhper-liang/dsh-autopilot`) are documented in this file.

## [0.6.1] - 2026-12-26

### Fixed
- **DSH `0.3.0-rc.4` Host Compatibility**:
  - Migrated model catalog lookup to `ctx.modelController.catalog()` with legacy `ctx.sessionController.modelCatalog()` fallback.
  - Updated `sessionController.list({}, signal)` to unwrap `{ items }` and read titles from `projections.values.title`, normalized `sessionPersistence.list()` `SessionPersistenceSnapshot.header` entries, and updated `extractAgentMeta()` to read `ctx.sessionTitle.get(agent.session)?.title` and `agent.session.header.cwd` while filtering `subagent`/`side` origins and `autopilot-consolidate-*` internal sessions.
  - Excluded routine `compaction/prune` and `compaction/start` events (and errored `compaction/end`) from compaction reset detection in `context-sync.ts` and `telemetry.ts` so Master's `systemPrompt` remains byte-frozen across prunes.
  - Updated ephemeral internal session creation (`autopilot-{triage,distill,consolidate}-*`) to prefer `sessionController.create({ sessionId, cwd })` and cleanup to call `workspaceRegistry.archiveSession(sessionId, { stopActivity: true })` with legacy fallbacks.
  - Updated `webServer` route handlers and `AutopilotBridge.handleHttp` to accept the admitted `peer` parameter, skip redundant `connection.admit(req)`, and reject non-owner peers with HTTP `403`.
  - Froze per-session Worker static `systemPrompt` sections between true compaction resets (cleaning up on disposal) and moved section `order` to `910` to avoid colliding with `SECTION_ORDERS.FILE_REFERENCE = 900`.
  - Treated disjoint camelCase DSH `TokenUsage.inputTokens` as uncached input tokens to avoid double-subtracting `cacheReadTokens` / `cacheWriteTokens`.
- **DSH `0.3.0-rc.4` Client & Manifest Compatibility**:
  - Updated `settings.section` to invoke the provided `{ close }` callback when opening memory files (with `document.dispatchEvent(Escape)` fallback).
  - Moved `SessionRowHider` to the unconditionally mounted `sidebar.session.row.trailing` slot, added deterministic `[data-row-key="session:autopilot-*"]` CSS hiding (including `autopilot-consolidate-*`), and updated workspace-group sibling checks for the flattened `.groupSection` DOM.
  - Added `resolveAutopilotEndpoint()` across `api.ts` and `store.ts` to support `<base href="./">` subpath reverse proxies and Electron Desktop `globalThis.__DSH_TRANSPORT__.streamBaseUrl`, including cross-origin `credentials: 'include'` and `EventSource({ withCredentials: true })`.
  - Added `--dsh-frame-leading-clearance` header padding on `.ap-header`, portaled `GlobalOverlay` modals/toasts to `document.body` via `createPortal`, expanded native `schedules` sidebar hiding CSS to all 8 DSH locales, and moved the panel badge to `sidebar.panellist.trailing`.
  - Removed `dsh.client.immediately: true` (conflicting with stage-1 boot and script isolation) and declared `engines.dsh: ">=0.2.2-rc.5"`.

### Changed
- Added invariant lint and test gates (`scripts/lint-invariants.mjs`, `test/invariants.test.ts`), pruned duplicate documentation, and added `AGENTS.md`.

## [0.6.0] - 2026-12-05

### Added
- **Native DSH Automation Integration (`看板（自动化任务）`)**:
  - Renamed the Kanban sidebar entry to `看板（自动化任务）` (`Kanban (Automation)`) and hid the duplicate native DSH `自动化任务` sidebar entry via CSS `:has()`.
  - Added a dedicated **`自动化任务`** (`AutomationView`) tab alongside `任务看板` and `记忆中心`, with full status filter pills (`已开启` / `已暂停` / `已结束` / `全部`), search, clear-ended (`DELETE /api/autopilot/schedules/inactive`), and a split `+ 新建 [▾]` button matching DSH native controls.
  - Added **`ScheduleDetailDrawer`** supporting full rule editing, paginated delivery history (`GET /api/autopilot/schedules/:id/history`) with localized status labels, and one-click **`纳入看板`** (`POST /api/autopilot/schedules/:id/adopt`).
  - Upgraded `src/schedule.ts` with complete `RRULE` parsing (`FREQ=DAILY;COUNT=1` → `仅一次`, weekly/monthly/hourly/minutely rules), relative countdown formatting, and safe nonexistent-date skipping for monthly schedules (e.g., Feb 31).
  - Enhanced Master's `autopilot_task_create` tool and prompt to prioritize creating Kanban-backed scheduled tasks with atomic session/schedule rollback.
- **0-Token Workspace Memory Scaffold & Lossless Migration**:
  - Added `skills/autopilot-memory/templates/rules.md` and `ensureWorkspaceScaffold()` (`POST /api/autopilot/bootstrap`) to idempotently initialize 4 global files + 4 per-workspace core `.md` files (`profile.md`, `rules.md`, `board.md`, `scratchpad.md`) in a single Git commit with zero LLM token usage; unfilled `<!-- autopilot:template -->` placeholders are excluded from Master/Worker context.
  - Added lossless migration (`src/legacy-memory.ts`, `src/memory-items.ts`) from legacy v0.3 `memory/` files into `long_term/` and `inbox/` while preserving IDs and timestamps, with graceful startup fallback when Git is unavailable.
  - Added incremental JSONL session journals with per-batch distillation cursors (`src/session-journal.ts`) so interrupted multi-batch distillations resume only unfinished batches across restarts.
- **DSH-Native UI System, Settings Redesign & Additive `SkillPicker`**:
  - Built reusable `--dsw-*` native UI primitives (`src/client/components/DshPrimitives.tsx`: `DshSelect`, `DshSwitch`, `DshFilterPills`, `DshSplitButton`, `DshFormCard`, `DshFormRow`) with automatic upward flip detection near viewport edges, eliminating native `<select>`, `<fieldset>`, and raw checkboxes.
  - Redesigned **Settings → 自动挡** (`AutopilotSettingsSection`) with DSH rounded cards, optimistic updates, merged dual-track permission guide, 0-token initialization checks, and workspace project profiles (`profile.md`).
  - Registered `autopilot-memory` directly into DSH's global `/` skill catalog with an independent `memorySkillEnabled` toggle; added per-task additive `SkillPicker` (`+ 添加技能` searchable popover) in `CreateTaskModal` and `TaskDrawer`.
- **Memory Hub Upgrades**:
  - Unified track/workspace filtering + single search bar (live tree filtering + Enter for bilingual Chinese bigram + English full-text search across both tracks).
  - Added file rename/delete with core-file protection, lazy-loaded Git history (`GET /api/autopilot/memory/git/history`), commit Diff viewer, single-file & full-repo Git revert, archived proposal restore, structured Tidy report, isolated AI Consolidation (`replace_section` with exact heading-level matching), and non-mutating `MemoryContextPanel` for Master/Worker previews.

### Changed & Optimized
- Decluttered `MemoryHub` by moving the dual-track permission banner and workspace profile bar into **Settings → 自动挡** and removing `+ 新建 .md` and duplicate tree filter inputs.
- **Full-Stack Performance**:
  - Cold start now fetches only lightweight `/api/autopilot/snapshot`; `/snapshot` uses O(1) `getMasterTelemetrySummary()` without cloning `master.session.snapshotEvents()`.
  - `agent/status` events broadcast SSE only for Autopilot-managed sessions; added `FileMemoCache` caching to `AutopilotStore`, short-TTL view caches to `MemoryManager`, and 3-second caching to `auditLongTermDirtyStateAsync`.
  - Split `MemoryFileTree` (`React.memo`) and isolated `MemoryEditorPane` keystroke state; stabilized primitive selectors in `AutopilotWorkbench`, `RightDockKanban`, and `SidebarItems`; coalesced sidebar hiding via `requestAnimationFrame`; removed expensive `backdrop-filter` and added CSS `contain: layout style`.

### Fixed
- Preserved original `RRULE` timing when saving non-timing edits (e.g., title changes) in `ScheduleDetailDrawer`, and locked execution target editing for Kanban-bound schedules.
- Made custom board reminders (`仅浮回提醒` and scheduler-unavailable fallback) honor the selected `timeZone` instead of browser local time.
- Rolled back written Markdown files when a `long_term/` approval Git commit fails (e.g., `index.lock`) so retries never duplicate memory entries.
- Fixed client store `snapshotInFlight` / `memoryInFlight` promise cleanup so subsequent refreshes are never blocked after the first fetch.
- Fixed Cordis 4 `sessionPersistence` access safety, schedule creation rollback orphan session cleanup, and exact heading-level validation for consolidation proposals.

## [0.5.1] - 2026-12-04

### Fixed
- Aligned `lib/client.js` `window.__ModuleLoader__.load({ id })` with the scoped npm package name `@zhper-liang/dsh-autopilot`.
- Added GitHub Actions CI & Release workflows and `docs/RELEASE.md`.

## [0.5.0] - 2026-12-04

### Added
- Initial open-source release of **Automatic** (`@zhper-liang/dsh-autopilot`) with Hub-and-Spoke routing, KV-safe frozen prefixes + live KV telemetry, 3-tier wakeup funnel with ephemeral budget triage, 5-column Kanban, dual-track File-First memory with Git audit, bundled `autopilot-memory` skill, and zero-dependency `autopilot-push` CLI.
