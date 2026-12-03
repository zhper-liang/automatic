import { randomUUID } from 'node:crypto';
import type { InboxEvent, TriageVerdict } from './types.ts';

export const TRIAGE_SESSION_PREFIX = 'autopilot-triage-';
export const DISTILL_SESSION_PREFIX = 'autopilot-distill-';

export function isTriageSessionId(sessionId: string): boolean {
  return sessionId.startsWith(TRIAGE_SESSION_PREFIX);
}

export function isDistillSessionId(sessionId: string): boolean {
  return sessionId.startsWith(DISTILL_SESSION_PREFIX);
}

/**
 * Parses a fallback verdict from plain assistant text when a cheap triage model
 * replies without calling `autopilot_triage_verdict`.
 */
export function parseFallbackTriageVerdict(assistantText: string | undefined): TriageVerdict {
  const trimmed = (assistantText ?? '').trim();
  if (!trimmed) return { verdict: 'NO_ACTION' };
  const stripped = trimmed.replace(/^[`*_>\s]+|[`*_.\s!！。]+$/g, '');
  if (/^NO_ACTION\b/i.test(stripped)) {
    return { verdict: 'NO_ACTION' };
  }
  return {
    verdict: 'ESCALATE',
    summary: trimmed.replace(/\s+/g, ' ').slice(0, 600),
  };
}

export interface ActiveTriageRun {
  readonly sessionId: string;
  readonly batch: InboxEvent[];
  readonly createdAt: string;
  verdict?: TriageVerdict;
  dispatched: boolean;
  settled: boolean;
}

/**
 * Tracks active ephemeral triage runs (one short-lived session per drained inbox batch)
 * and enforces idempotent verdict recording & cleanup.
 */
export class TriageCoordinator {
  private readonly activeRuns = new Map<string, ActiveTriageRun>();

  createRun(batch: InboxEvent[], nowIso: string): ActiveTriageRun {
    const sessionId = `${TRIAGE_SESSION_PREFIX}${randomUUID().slice(0, 8)}`;
    const run: ActiveTriageRun = {
      sessionId,
      batch,
      createdAt: nowIso,
      dispatched: false,
      settled: false,
    };
    this.activeRuns.set(sessionId, run);
    return run;
  }

  markDispatched(sessionId: string): void {
    const run = this.activeRuns.get(sessionId);
    if (run) run.dispatched = true;
  }

  getRun(sessionId: string): ActiveTriageRun | undefined {
    return this.activeRuns.get(sessionId);
  }

  hasRun(sessionId: string): boolean {
    return this.activeRuns.has(sessionId);
  }

  recordVerdict(sessionId: string, verdict: TriageVerdict): ActiveTriageRun {
    const run = this.activeRuns.get(sessionId);
    if (!run) throw new Error(`Active triage session not found: ${sessionId}`);
    run.verdict = {
      verdict: verdict.verdict === 'ESCALATE' ? 'ESCALATE' : 'NO_ACTION',
      ...(verdict.summary?.trim() ? { summary: verdict.summary.trim() } : {}),
      ...(verdict.suggestedAction?.trim() ? { suggestedAction: verdict.suggestedAction.trim() } : {}),
      ...(verdict.urgent === true ? { urgent: true } : {}),
    };
    return run;
  }

  settleRun(sessionId: string, fallbackAssistantText?: string): { run: ActiveTriageRun; finalVerdict: TriageVerdict } | null {
    const run = this.activeRuns.get(sessionId);
    if (!run || run.settled) return null;
    run.settled = true;
    this.activeRuns.delete(sessionId);
    const finalVerdict = run.verdict ?? parseFallbackTriageVerdict(fallbackAssistantText);
    return { run, finalVerdict };
  }

  failRun(sessionId: string): ActiveTriageRun | null {
    const run = this.activeRuns.get(sessionId);
    if (!run || run.settled) return null;
    run.settled = true;
    this.activeRuns.delete(sessionId);
    return run;
  }

  clearRuns(): ActiveTriageRun[] {
    const runs = [...this.activeRuns.values()];
    for (const run of runs) run.settled = true;
    this.activeRuns.clear();
    return runs;
  }

  clear(): string[] {
    return this.clearRuns().map((run) => run.sessionId);
  }
}
