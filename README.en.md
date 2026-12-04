<div align="center">

<img src="./docs/assets/banner.svg" alt="Automatic (dsh-autopilot) — Autonomous Hub-and-Spoke Autopilot for DeepSeek Harness" width="100%" />

<br />
<br />

# Automatic

### Put DeepSeek Harness on True Autopilot

**Turn a manual, tab-juggling chat harness into an always-on personal AI command center built to run cleanly for 30+ days.**

<p>
  <a href="./README.md">简体中文</a>
  &nbsp;|&nbsp;
  <strong>English</strong>
</p>

<p>
  <img src="https://img.shields.io/badge/Version-v0.6.0-0EA5E9?style=flat-square&logoColor=white" alt="Version v0.6.0" />
  <img src="https://img.shields.io/badge/DeepSeek_Harness-%3E%3D%200.2.2--rc.5-6366F1?style=flat-square" alt="DSH 0.2.2-rc.5+" />
  <img src="https://img.shields.io/badge/Node.js-%3E%3D%2022.19-10B981?style=flat-square&logo=node.js&logoColor=white" alt="Node 22.19+" />
  <img src="https://img.shields.io/badge/Runtime_Deps-0-0F172A?style=flat-square" alt="Zero Runtime Dependencies" />
  <img src="https://img.shields.io/badge/Tests-33%2F33_Passing-22C55E?style=flat-square" alt="33 Tests Passing" />
  <img src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" alt="MIT License" />
</p>

<p>
  <a href="#why-automatic"><strong>Why Automatic</strong></a>
  &nbsp;·&nbsp;
  <a href="#five-breakthroughs"><strong>Five Breakthroughs</strong></a>
  &nbsp;·&nbsp;
  <a href="#architecture"><strong>Architecture</strong></a>
  &nbsp;·&nbsp;
  <a href="#30-second-quickstart"><strong>30-Second Quickstart</strong></a>
  &nbsp;·&nbsp;
  <a href="#documentation"><strong>Docs</strong></a>
</p>

</div>

---

## Why Automatic

The moment you juggle **5 codebases, 3 background experiments, and a dozen spontaneous ideas**, traditional AI coding harnesses hit four walls fast:

1. **Tab Hell**: Sessions scatter across workspaces. Knowing what finished, what hit an approval prompt, or what crashed means clicking through tabs one by one.
2. **Silent KV-Cache Thrashing**: Drop a timestamp or live task list into a system prompt and every single tool call busts tens of thousands of cached prompt tokens—slower responses, multiplied bills.
3. **30-Day Context Rot**: Leave a coordinator running for a week and routine heartbeats + `NO_ACTION` checks bloat its history until compaction wipes out real decisions—or worse, agents litter your git repos with `task_plan.md` files.
4. **Babysitting Your Own Assistant**: Picking directories, selecting models, writing background briefs, wiring cron jobs—you hired an assistant, yet somehow became its full-time project manager.

> [!IMPORTANT]
> **Meet `Automatic` (npm package: `@zhper-liang/dsh-autopilot`).**
>
> Built around a **1 Invisible Master Orchestrator → Isolated Workspaces → Parallel Worker Sessions** Hub-and-Spoke architecture, combining Anthropic's *Building Always-On Agents* primitives, **KV-Safe Frozen Prefixes**, **Ephemeral Budget Triage**, and a **File-First Dual-Track Memory Hub**—with **zero external runtime dependencies** and native DeepSeek Harness UI integration.

### At a Glance: Manual DSH vs. Automatic

| Capability | Manual DSH | With **Automatic** |
| :--- | :--- | :--- |
| **Dispatch & Routing** | Pick workspace → open session → pick model → explain context | Hit **`Alt+K`** anywhere, drop one sentence—Master reads workspace profiles, **picks the right repo, and dispatches automatically** |
| **Global Visibility** | Click through workspaces and scroll threads to check status | Dedicated sidebar **Master + Kanban (Automation)** twin entries; 3-view workbench (`Kanban / Automation / Memory`) |
| **Prompt KV-Cache** | Dynamic system prompts recalculate every step, busting prefix cache | **100% byte-frozen `systemPrompt`** between compactions; live state & memory diffs flow via append-only tail deltas + live top-bar KV telemetry |
| **Long-Running Heartbeats** | Heartbeats pollute the main thread until it compacts repeatedly | **3-Tier Wakeup Funnel**: 0-Token Gatekeeper → Cheap Ephemeral Triage (`NO_ACTION` dropped silently) → Escalate only real decisions to Master |
| **Memory & Project Context** | Lost after compaction, or dumped into your business git repos | Isolated `~/.dsh/autopilot` **0-Token Scaffold + Dual-Track Memory**: 0-approval `runtime/` + approval-gated, **Git-audited `long_term/`** + bundled memory skill |
| **Scheduling & External Hooks** | Tasks, native automations, and external scripts live in separate silos | **Native DSH Automation Integration**: status pills, delivery history, one-click `Adopt to Kanban`, timezone-accurate reminders + **`autopilot-push`** CLI |

---

## Five Breakthroughs

### 01 · Native Twin Sidebar + DSH Design System + Instant `Alt+K`
Instead of bolting on a separate chat wrapper, **Automatic melts directly into native DSH**:
- **Front-of-Sidebar Twin Entries**: Dedicated **Master Assistant** (`order: -101`, preserving 100% of native DSH image, attachment, reasoning, and tool rendering with an auto-docked right-hand mini Kanban) and **Kanban (Automation)** (`order: -100`, with a live needs-attention badge and automatic hiding of the duplicate native Automations sidebar row).
- **100% DSH-Native UI Primitives & Fast Rendering**: Custom `--dsw-*` dropdowns (`DshSelect`), toggles (`DshSwitch`), filter pills, grouped form cards, and an additive **`SkillPicker`** styled after DSH's `/` menu—zero native `<select>` or `<fieldset>` clutter, single lightweight `/snapshot` cold start, and memoized/isolated rendering.
- **Zero-Footprint Internal Home**: Master and ephemeral background sessions (`autopilot-triage-*`, `autopilot-distill-*`) live strictly inside `~/.dsh/autopilot`—**never polluting `~` or your business repositories**—and automatically hide duplicate rows and internal workspace groups in the sidebar.
- **Capture From Anywhere**: Press **`Alt+K`** on any screen to open a single-line capture bar and hand off a task immediately; destructive or high-frequency board actions include a **5-second Undo Toast**.

---

### 02 · Hermes-Style 5-Column Kanban × Full Native Automation Integration
Rough ideas, scheduled follow-ups, live runs, approvals, and every native DSH recurring schedule converge into one 3-tab workbench (`Kanban` · `Automation` · `Memory Hub`):
- **5 Auto-Collapsing Columns**: `Triage → Scheduled / Later → Running → Needs You / Blocked → Done`. Live `running` state is always projected from DSH runtime—never persisted to disk—eliminating phantom "stuck running" cards after restarts.
- **1:1 Native DSH Automation Parity**: Filter by `Active / Paused / Ended / All`, search, clear ended schedules, inspect paginated **delivery history**, or click **`Adopt to Kanban`** on any standalone schedule to bind a dedicated Worker card. `NativeScheduleCard` renders human-readable `RRULE` rules (`FREQ=DAILY;COUNT=1` → one-shot) and relative countdowns, opens a full edit drawer on click, preserves complex `RRULE` rules on title-only edits, and locks target sessions for Kanban-bound tasks.
- **Command Strip + Slide-Out Side Drawer**: Quick-dispatch bar to Master, workspace `DshSelect` filter, real-time search, and manual **`Nudge`** scan; click any card to open a **Side Drawer** with 0-Token Markdown editing, per-task additive **`SkillPicker`**, one-click Master **Specify / Decompose**, live session tails, and bound schedule controls.
- **Automation Built Into Every Task**: Split header button `+ New [▾]` unifies **Triage / Run Now / One-Shot Scheduled (timezone-accurate) / Recurring (native `dsh-schedule`, safely skipping nonexistent monthly dates like Feb 31)**; Master's `autopilot_task_create` likewise prioritizes Kanban-backed scheduled tasks with atomic rollback.

---

### 03 · KV-Safe Frozen Prefix + Live Telemetry Badge
The silent killer of always-on agents is **prefix cache invalidation on every tool step**. Automatic engineers around it from first principles—and gives you live proof:
- **Byte-Level Frozen `systemPrompt`**: Between context compactions or restarts, Master's `systemPrompt` remains **100% byte-identical**. Even when you edit long-term memory or approve a new workspace profile mid-conversation, the prefix is never mutated in place.
- **Append-Only Tail Sync with Dual Thresholds**: Live dashboards (`dispatch_state.md`, active `board.md`, open tasks, memory index overview) and mid-run `[Memory File Diff]` updates append cleanly to the tail—emitting a Full Snapshot every **10 real user turns or 90 minutes** (and automatically after compaction), compact Hash Deltas on local changes, and **0 bytes** when unchanged. Direct sidebar chats stay fresh on demand via `autopilot_context_sync`.
- **Built-In KV Observability**: A live **KV telemetry pill** in the workbench header (backed by `GET /api/autopilot/telemetry` and `kv_telemetry.json`) tracks prompt evaluations per run, static vs. dynamic mutation attribution, and multi-provider cache hit rates (DeepSeek, OpenAI, Anthropic).

---

### 04 · 3-Tier Wakeup Funnel + Cheap Ephemeral Triage (Zero 30-Day Noise)
A persistent coordinator is only as sharp as its signal-to-noise ratio. Automatic filters routine wakeups through a 3-tier funnel:

1. **Tier 1 · Deterministic Gatekeeper (0 Tokens)**: Handles due board snoozes (0-Token board resurfaces bypass `quietHours`), running-worker busy guards, startup catch-up ticks, and one-shot `nextNudgeAt` cleanup.
2. **Tier 2 · Ephemeral Triage Session (`triageModel`)**: When items are due or `EventInbox` receives external events, a disposable session on a fast, low-cost model (with read-only lookup tools + `autopilot_triage_verdict`) inspects the batch. **80–90% of `NO_ACTION` ticks are discarded cleanly—writing zero turns to Master's history**—and the session is torn down immediately.
3. **Tier 3 · Resident Master (`autopilot-master`)**: Wakes up only for concise, verified escalations that genuinely require cross-workspace coordination or user attention.

---

### 05 · File-First Dual-Track Memory × 0-Token Scaffold × Git Audit & Rollback
Inspired by Magpie's File-First architecture, every memory lives in plain, human-editable `.md` files—**transparent, auditable, and zero black boxes**:

- **0-Token One-Click Scaffold + Lossless v0.3 Migration**: On startup or via **One-Click Init (0 Token)** in **Settings → Autopilot**, Automatic idempotently provisions 4 global files + 4 core files per workspace (`profile.md`, `rules.md`, `board.md`, `scratchpad.md`) in a single Git commit. Unfilled placeholder templates are excluded from LLM context (0 extra tokens). Legacy `memory/` directories migrate losslessly with graceful fallback when Git is unavailable.
- **Strict Track Separation & Single Source of Truth**:
  - **System A · Runtime Memory (`runtime/`)**: Agents write `dispatch_state.md`, `board.md`, `scratchpad.md`, and `plans/*.md` with **zero approval friction** (protected by file locks + atomic rename). `board.md` mechanical YAML headers are auto-projected from `tasks.json`, eliminating status drift forever.
  - **System B · Long-Term Memory (`long_term/`)**: User preferences, assistant persona, project rules, topical knowledge, and ≤300-token workspace profiles (**`profile.md`**) enter only via **Memory Hub approval or direct editor save**, automatically recorded with a Git commit (with automatic rollback on commit failure so retries never duplicate entries) and picked up on the next turn via `FileMemoCache` (stat + SHA-256).
  - **Host-Side Git Dirty Audit & Lazy Version Rollback**: Continuously checks `git status` on `long_term/` and surfaces an instant security alert banner if anything bypasses approval. Memory Hub lazy-loads Git commit history, commit diffs, and single-file or full-repo revert.
- **Unified Filter/Search + Incremental Session Journals + AI Consolidation + Context Preview**:
  - Unified track/workspace filter + single input (live tree filtering + Enter for bilingual Chinese bigram + English full-text search across both tracks);
  - Complete session transcripts persist incrementally to JSONL with batch-level distillation cursors; trigger **Distill Now** (zero API key via `memoryModel`), **AI Consolidation** (`replace_section` proposals with exact heading-level matching), archive restore, and non-mutating **Frozen Context Preview** for Master & Workers.
- **Converged 4-Tool Surface + Registered Global `/` Skill**: Memory & sync collapse cleanly into 4 orthogonal tools (`autopilot_context_sync`, `autopilot_memory_find`, `autopilot_runtime_write`, `autopilot_memory_propose`). Ships with **[`autopilot-memory`](./skills/autopilot-memory/SKILL.md)** registered directly into DSH's global skill catalog and controlled by a dedicated toggle in **Settings → Autopilot**.

---

## 4-Role Model Orchestration: Put Every Token to Work

Switch any role live from **Settings → Autopilot**—no restart required:

| Role | Setting | Responsibility | Recommended Choice |
| :--- | :--- | :--- | :--- |
| **Master Orchestrator** | `masterModel` | Cross-workspace planning, auto-routing, decomposition & direct chat | Flagship reasoning / planning model |
| **Workspace Workers** | `workerDefaultModel` | Isolated coding, research, execution & structured reporting | Primary coding model (overridable per task) |
| **Ephemeral Triage** | `triageModel` | Disposable heartbeat & external inbox filtering (`NO_ACTION` killer) | Fast, ultra-low-cost model |
| **Memory & Profiles** | `memoryModel` | Zero-key memory distillation & workspace `profile.md` generation | Cost-effective long-context summarization model |

---

## Architecture

```mermaid
flowchart TB
  User["User Surfaces<br/>Sidebar Master · Kanban (Automation) · Alt+K Quick Capture"]

  subgraph Funnel["3-Tier Wakeup & Routing Engine"]
    L1["Tier 1: Deterministic Gatekeeper (0 Tokens)<br/>Snooze · Deadline · Busy Guard · QuietHours"]
    L2["Tier 2: Ephemeral Triage (triageModel)<br/>Drops NO_ACTION · Zero History Pollution"]
    Master["Tier 3: Resident Master (autopilot-master)<br/>KV-Safe Frozen Prefix + Tail Dual-Threshold Delta"]
  end

  subgraph Workers["Isolated Workspaces (Hub-and-Spoke)"]
    W1["Workspace A Worker<br/>Isolated Context · Native Tools / MCP / Skills"]
    W2["Workspace B Worker<br/>autopilot_report Direct to Kanban (0 Master Tokens)"]
  end

  subgraph Memory["~/.dsh/autopilot (File-First Dual-Track Memory)"]
    SysA["runtime/ (System A · 0-Approval Writes)<br/>dispatch_state · auto-projected board · scratchpad"]
    Inbox["inbox/pending/ (Proposal Review Queue)<br/>Zero-Key Distill · Evidence Cards · Approval Flow"]
    SysB["long_term/ (System B · Git Audited)<br/>global/*.md · workspaces/*/profile & rules"]
  end

  User --> Master
  User -.->|"One-click decision / follow-up"| Workers
  L1 -->|"Due / External Events"| L2
  L2 -->|"Escalations Only"| Master
  Master -->|"Auto-select workspace & dispatch"| W1 & W2
  W1 & W2 -->|"Direct Kanban SSE"| User
  Master & W1 & W2 <-->|"FileMemoCache + 4 Tools + autopilot-memory Skill"| SysA
  Master & W1 & W2 -->|"autopilot_memory_propose"| Inbox
  Inbox -->|"User Approval + Git Commit"| SysB
  SysB -.->|"Compaction Re-baseline / Tail Diff"| Master
```

---

## 30-Second Quickstart

Requires **Node.js `>= 22.19.0`** (Node 24 recommended) and **DeepSeek Harness `>= 0.2.2-rc.5`**. Prebuilt host & browser bundles (`lib/index.js` + `lib/client.js`) are checked in—**clone, mount, and go with zero runtime dependencies**.

### 1. Install from the DSH interface

1. In the DeepSeek Harness sidebar, open **Plugins** and click **Add Plugin**.
2. Paste the npm package name below and click **Install**. If the mainland China mirror cannot find the package yet, switch **Install source** to the **official npm registry**.

   ```text
   @zhper-liang/dsh-autopilot
   ```

3. Select **Enable now** if prompted. Look for **Master Assistant** and **Kanban (Automation)** in the sidebar. Restart the current DSH instance if prompted.

You can also paste the GitHub repository URL, `https://github.com/zhper-liang/automatic`, into the same field.

<details>
<summary>Terminal install (Web profile)</summary>

```sh
dsh plugin --profile web add @zhper-liang/dsh-autopilot --registry=https://registry.npmjs.org/
```

See the [deployment guide](./docs/GUIDE.md) for local, offline, and development installs.

</details>

### 2. First 60 Seconds Inside DSH

1. **Open `Settings` → `Autopilot`**: Pick your 4 role models (`masterModel`, `workerDefaultModel`, `triageModel`, `memoryModel`), verify `autopilot-memory` is enabled, and click **One-Click Init (0 Token)** to scaffold all workspace memory templates and the Master session.
2. **Generate Workspace Profiles right in `Settings` → `Autopilot`**: Click **Generate Profile** on active repos so a lightweight worker proposes a ≤300-token `profile.md`; approve it in **Memory Hub** so Master understands every project.
3. **Press `Alt+K` anywhere, use the Kanban Quick Dispatch bar, or switch to the `Automation` tab**: Master routes ad-hoc tasks automatically, while all recurring/scheduled jobs live in one unified view with one-click **Adopt to Kanban**.
4. **Click `Master Assistant` in the sidebar**: Enjoy the full native DSH chat with an auto-docked mini Kanban on the right and a live KV telemetry badge on top.

### 3. Wire External Events Into Your Autopilot (GPU / CI / Cron / Git Hooks)

Use the zero-dependency CLI (`autopilot-push` when installed as a package, or `npm run push` inside the repo) to deliver deduplicated external events or memory proposals:

```sh
# Write directly to EventInbox on disk (deduplicated by --key)
npm run push -- --title "GPU-2 Training Finished" --body "exp-42 val acc 89.1%" --key "gpu2:exp42"

# Push live over HTTP to a running DSH instance and trigger triage immediately
npm run push -- --url http://127.0.0.1:3000 --cookie "dsh_session=..." --title "PR #42 CI Failed"

# Stage a long-term memory proposal in Memory Hub
npm run push -- --candidate "Training logs always live under /data/logs" --layer project --project /path/to/your-project
```

---

## Engineering Specs

| Metric | Detail |
| :--- | :--- |
| **Runtime Dependencies** | **`0`** (Node built-ins only + host-provided React & DSH `--dsw-*` theme tokens) |
| **Package Footprint** | **18 files / ~181 kB** tarball (prebuilt pure-ESM `lib/index.js` + `lib/client.js` + `skills/`) |
| **Security & Concurrency** | DSH trust fence on `/api/autopilot/*`; isolated Git audit on `long_term/` (graceful startup without Git); `flock` + atomic writes |
| **Lifecycle & Verification** | Leak-free Cordis 4 `ctx.effect` teardown; **33 automated end-to-end tests** (including `node_modules` sandbox & mounted client bundle tests) |

<details>
<summary><strong>Expand Repository Layout & Local Dev Commands</strong></summary>

```text
automatic/                            # Repository root (npm package: @zhper-liang/dsh-autopilot)
├── LICENSE                           # MIT License
├── CHANGELOG.md                      # Version release history
├── README.md                         # Chinese homepage (default)
├── README.en.md                      # English homepage
├── cordis.bundle.yml                 # Default DSH plugin bundle patch
├── cordis.patch.example.yml          # DSH profile override template
├── skills/
│   └── autopilot-memory/             # Bundled, pre-enabled dual-track memory & self-compaction skill
│       ├── SKILL.md                  # Core instructions (4 tools, routing, 5 rules, compaction hygiene)
│       ├── examples.md               # Good vs. bad examples for retrieval, proposals & recovery
│       └── templates/                # dispatch_state / board / profile / rules / scratchpad templates
├── scripts/
│   ├── build-host.mjs                # esbuild pure-ESM host bundler -> lib/index.js
│   ├── build-client.mjs              # esbuild DSH browser bundler -> lib/client.js
│   └── autopilot-push.mjs            # Zero-dep external event & memory CLI (autopilot-push)
├── src/
│   ├── index.ts                      # Cordis plugin entry apply(ctx, config)
│   ├── types.ts                      # Core domain types & minimal DSH runtime contracts
│   ├── router.ts                     # Master/Worker/Triage/Distill routing, schedule binding/adoption & SSE
│   ├── schedule.ts                   # Native RRULE parsing, human-readable rules, countdowns & timing payloads
│   ├── context-sync.ts               # Phase 1 KV-Safe frozen prefix & dual-threshold tail sync engine
│   ├── telemetry.ts                  # Phase 0 KV cache hit-rate & prompt mutation telemetry
│   ├── triage.ts                     # Phase 2 ephemeral budget-model triage coordinator
│   ├── skills.ts                     # Bundled skills/* discovery, DSH skill registration & prompt injection
│   ├── prompts.ts                    # Master / Worker / Triage / Distill / Profile prompt builders
│   ├── tools.ts                      # Converged 4 memory/sync tools + task/schedule/workspace/triage tools
│   ├── heartbeat.ts                  # Deterministic gatekeeper, snooze wakeup & manual Nudge
│   ├── inbox.ts                      # Persistent EventInbox with dedupeKey & sequential drain
│   ├── filememo.ts                   # Magpie-style FileMemoCache (stat + SHA-256), atomic write & lock
│   ├── dual-memory.ts                # long_term (Git audit/revert) / runtime (0-token scaffold/board) / inbox
│   ├── legacy-memory.ts              # Lossless v0.3 memory/ migration to dual-track & inbox
│   ├── memory-items.ts               # Memory item identity normalization & exact line/section edits
│   ├── session-journal.ts            # Incremental JSONL session journals & batch distillation cursors
│   ├── memory.ts                     # Bilingual search, proposal approval, tidy report & AI consolidation
│   ├── store.ts                      # Cached atomic tasks / settings persistence
│   ├── bridge.ts                     # Same-origin /api/autopilot/* REST + SSE + history/adopt/git routes
│   ├── notify.ts                     # Outbox mobile push adapter (Bark / ntfy / Feishu / Generic)
│   └── client/                       # DSH Web UI (DshPrimitives, AutomationView, Settings, MemoryHub)
├── lib/
│   ├── index.js                      # Prebuilt pure-ESM host entry (node_modules-safe)
│   └── client.js                     # Prebuilt browser module (window.__ModuleLoader__ format)
├── docs/                             # Detailed PRD, architecture, memory specs, guide & code index
└── test/
    ├── autopilot.test.ts             # Host end-to-end, Phase 0–4, migration, 0-token scaffold, schedule & perf tests
    └── client-bundle.test.ts         # Browser VM load, mounted UI routes, node_modules install & CLI tests
```

```sh
# Install development dependencies from the lockfile
npm ci

# Run typecheck, host+client build, and all 33 automated tests
npm run check
```

</details>

---

## Documentation

> Note: Detailed engineering specs under `docs/` are currently authored in Chinese.

| Document | Highlights |
| :--- | :--- |
| [Changelog (CHANGELOG.md)](./CHANGELOG.md) | Release notes from v0.5.0 through v0.6.0 |
| [Deployment & Usage Guide (GUIDE.md)](./docs/GUIDE.md) | Mounting profiles, 0-token init, 4-role models, Automation integration, Memory Hub & CLI push |
| [Product Requirements (PRD.md)](./docs/PRD.md) | Hub-and-Spoke positioning, Non-Goals & v0.3 → v0.6 evolution |
| [KV-Safe & Memory Skill Spec (MEMORY_SKILL_AND_KV.md)](./docs/MEMORY_SKILL_AND_KV.md) | Phase 0–4 spec: frozen prefix, ephemeral triage, `profile.md`, 4 tools & skill discipline |
| [Dual-Track Memory Spec (MEMORY_CONTEXT.md)](./docs/MEMORY_CONTEXT.md) | `long_term/` × `runtime/` × `inbox/` layout, permission matrix & engineering pitfalls |
| [System Architecture (ARCHITECTURE.md)](./docs/ARCHITECTURE.md) | Dual-end layering, 3-tier wakeup flow, invisible internal sessions & Automation fusion |
| [Engineering Conventions (CONVENTIONS.md)](./docs/CONVENTIONS.md) | DSH `0.2.2-rc.5` runtime invariants, concurrency safety & release gates |
| [Update & Release Playbook (RELEASE.md)](./docs/RELEASE.md) | GitHub Actions CI/CD, 5-step release workflow, local DSH upgrade & rollback guide |
| [Code & Module Index (INDEX.md)](./docs/INDEX.md) | 1-minute map of every source module, bundled skill & runtime state directory |

## Feedback and Contributions

When reporting a bug, include your DeepSeek Harness and Node.js versions, steps to reproduce, and relevant errors. Before opening a pull request, run `npm run typecheck`, `npm run build`, and `npm test` from the repository root. [Open an issue](https://github.com/zhper-liang/automatic/issues)

---

<div align="center">

**Built for builders who refuse to babysit their AI agents.**

Released under the [MIT License](./LICENSE).

</div>
