# AGENTS.md — dsh-autopilot

Dual-end Cordis plugin (`@zhper-liang/dsh-autopilot`) for DeepSeek Harness (DSH `>= 0.2.2-rc.5`).

## Gate

- Run `npm run check` (`typecheck` -> `lint` -> `build` -> `test`) before committing.
- Static & runtime invariants (0 host runtime deps, host/client import boundaries, `kebab-case.ts` / `PascalCase.tsx`, DSH-native UI controls, no `backdrop-filter`, `ctx.effect` teardown, 4-tool memory convergence, lossless JSON tool outputs, doc links) are enforced by `tsconfig.json`, `scripts/lint-invariants.mjs`, and `test/invariants.test.ts`.
- Whenever `src/` changes, commit the rebuilt `lib/index.js` and `lib/client.js` (CI rejects bundle drift).

## Irreducible Domain & Runtime Traps

- **Frozen Master `systemPrompt`**: DSH calls `systemPrompt.section.text()` on every tool step (measured `maxEvalsPerRun: 5`). Keep Master's `systemPrompt` byte-frozen between compactions; route live dashboards and mid-run `long_term/` diffs through `MasterContextSync` tail snapshots/deltas (`src/context-sync.ts`).
- **DSH Contracts**: Confine DSH host/UI duck types to `src/types.ts` and `src/client/types.ts`. When reading `agent.session.snapshotEvents()`, keep `user/message` with `data.source.kind === 'user'` and `assistant/message` blocks with `type === 'text'` only (skip `reasoning` and `assistant/attempt`).
- **State & Hot Paths**: Store all state under `~/.dsh/autopilot/` (never write planning files into user business repos). Keep `long_term/` approval-gated, internal sessions (`autopilot-{triage,distill,consolidate}-*`) hidden from user lists/distillation, `/api/autopilot/snapshot` O(1) without cloning `snapshotEvents()`, and user state actions 0-token. Roll back local writes if external side effects fail.
- **Release Branch Policy**: Local `main` keeps full history; public `origin/main` tracks `codex/public-main`. Never merge or force-push `main` to `origin/main`—cherry-pick release commits per `docs/RELEASE.md`.
