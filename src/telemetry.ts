import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isTrueCompactionEvent } from './context-sync.ts';
import { atomicWriteFile } from './filememo.ts';
import { stripUndefined } from './store.ts';
import type {
  CompiledMasterContext,
  DshSessionEvent,
  MasterTelemetrySnapshot,
  MasterTelemetrySummary,
  PromptEvalSample,
  UsageCacheSample,
} from './types.ts';

const MAX_RECENT_SAMPLES = 25;

function shortHash(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 16);
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function finiteNonNeg(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

function firstNum(...values: unknown[]): number | undefined {
  for (const v of values) {
    const n = finiteNonNeg(v);
    if (n !== undefined) return n;
  }
  return undefined;
}

function extractUsageRecord(event: DshSessionEvent): Record<string, unknown> | undefined {
  const data = asRecord(event.data);
  const msg = asRecord(data?.message);
  const msgMeta = asRecord(msg?.metadata);
  const dataMeta = asRecord(data?.metadata);
  const rawEvent = asRecord(event);

  return (
    asRecord(msg?.usage) ??
    asRecord(data?.usage) ??
    asRecord(msgMeta?.usage) ??
    asRecord(dataMeta?.usage) ??
    asRecord(rawEvent?.usage)
  );
}

function collectUsageKeyPaths(obj: Record<string, unknown>, out: Set<string>, prefix = '', depth = 0): void {
  if (depth > 3) return;
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    out.add(path);
    const child = asRecord(v);
    if (child) collectUsageKeyPaths(child, out, path, depth + 1);
  }
}

function parseUsageFields(usage: Record<string, unknown>): {
  hasCacheMetrics: boolean;
  cacheHitTokens: number;
  cacheMissTokens: number;
  cacheWriteTokens?: number;
  inputTokens: number;
  outputTokens: number;
} | null {
  const promptDetails = asRecord(usage.prompt_tokens_details) ?? asRecord(usage.promptTokensDetails);
  const inputDetails = asRecord(usage.input_tokens_details) ?? asRecord(usage.inputTokensDetails);
  const cacheObj = asRecord(usage.cache) ?? asRecord(usage.promptCache) ?? asRecord(usage.prompt_cache);
  const inputObj = asRecord(usage.input) ?? asRecord(usage.prompt);
  const outputObj = asRecord(usage.output) ?? asRecord(usage.completion);

  const deepseekHit = firstNum(
    usage.prompt_cache_hit_tokens,
    usage.promptCacheHitTokens,
    usage.cache_hit_tokens,
    usage.cacheHitTokens,
    cacheObj?.hit,
    cacheObj?.hitTokens,
    cacheObj?.hit_tokens,
  );
  const deepseekMiss = firstNum(
    usage.prompt_cache_miss_tokens,
    usage.promptCacheMissTokens,
    usage.cache_miss_tokens,
    usage.cacheMissTokens,
    cacheObj?.miss,
    cacheObj?.missTokens,
    cacheObj?.miss_tokens,
  );
  const anthropicRead = firstNum(
    usage.cache_read_input_tokens,
    usage.cacheReadInputTokens,
    usage.cache_read_tokens,
    usage.cacheReadTokens,
    usage.cacheRead,
    usage.cache_read,
    cacheObj?.read,
    cacheObj?.readTokens,
    cacheObj?.read_tokens,
    inputObj?.cacheRead,
    inputObj?.cache_read,
  );
  const anthropicWrite = firstNum(
    usage.cache_creation_input_tokens,
    usage.cacheCreationInputTokens,
    usage.cache_write_input_tokens,
    usage.cacheWriteInputTokens,
    usage.cache_write_tokens,
    usage.cacheWriteTokens,
    usage.cacheWrite,
    usage.cache_write,
    cacheObj?.write,
    cacheObj?.writeTokens,
    cacheObj?.write_tokens,
    cacheObj?.creation,
    inputObj?.cacheWrite,
    inputObj?.cache_write,
  );
  const genericCached = firstNum(
    usage.cached_tokens,
    usage.cachedTokens,
    usage.cached_input_tokens,
    usage.cachedInputTokens,
    usage.cachedContentTokenCount,
    promptDetails?.cached_tokens,
    promptDetails?.cachedTokens,
    inputDetails?.cached_tokens,
    inputDetails?.cachedTokens,
    inputObj?.cached,
    inputObj?.cachedTokens,
    cacheObj?.cached,
  );

  const rawInput = firstNum(
    usage.prompt_tokens,
    usage.promptTokens,
    usage.input_tokens,
    usage.inputTokens,
    usage.input,
    usage.prompt,
    usage.promptTokenCount,
    inputObj?.total,
    inputObj?.tokens,
    inputObj?.uncached,
  );
  const outputTokens =
    firstNum(
      usage.completion_tokens,
      usage.completionTokens,
      usage.output_tokens,
      usage.outputTokens,
      usage.output,
      usage.completion,
      usage.candidatesTokenCount,
      outputObj?.total,
      outputObj?.tokens,
    ) ?? 0;

  // DeepSeek explicit hit/miss schema
  if (deepseekHit !== undefined || deepseekMiss !== undefined) {
    const cacheHitTokens = deepseekHit ?? 0;
    const cacheMissTokens =
      deepseekMiss ?? (rawInput !== undefined ? Math.max(0, rawInput - cacheHitTokens) : 0);
    const inputTokens =
      rawInput !== undefined
        ? Math.max(rawInput, cacheHitTokens + cacheMissTokens)
        : cacheHitTokens + cacheMissTokens;
    return {
      hasCacheMetrics: true,
      cacheHitTokens,
      cacheMissTokens,
      inputTokens,
      outputTokens,
    };
  }

  // Anthropic / DSH TokenUsage / cacheRead+cacheWrite schema
  if (anthropicRead !== undefined || anthropicWrite !== undefined) {
    const cacheHitTokens = anthropicRead ?? 0;
    const cacheWriteTokens = anthropicWrite ?? 0;
    // DSH 0.3.x `TokenUsage` (`inputTokens` without raw snake_case/legacy total keys) defines
    // `inputTokens`, `cacheReadTokens`, and `cacheWriteTokens` as disjoint counts.
    const isDisjointDshUsage =
      usage.inputTokens !== undefined &&
      usage.input_tokens === undefined &&
      usage.prompt_tokens === undefined &&
      usage.promptTokens === undefined &&
      usage.input === undefined;
    // Detect whether rawInput already includes cached tokens (total >= read + write) vs uncached-only input.
    const rawIsTotal =
      !isDisjointDshUsage &&
      usage.input_tokens === undefined &&
      usage.cache_read_input_tokens === undefined &&
      rawInput !== undefined &&
      rawInput >= cacheHitTokens + cacheWriteTokens;
    const cacheMissTokens = rawIsTotal
      ? Math.max(0, rawInput - cacheHitTokens)
      : (rawInput ?? 0) + cacheWriteTokens;
    const inputTokens = rawIsTotal ? rawInput : cacheHitTokens + cacheMissTokens;
    return {
      hasCacheMetrics: true,
      cacheHitTokens,
      cacheMissTokens,
      ...(cacheWriteTokens > 0 ? { cacheWriteTokens } : {}),
      inputTokens,
      outputTokens,
    };
  }

  // OpenAI / Gemini / AI SDK schema (`prompt_tokens` / `inputTokens` includes `cached_tokens`)
  if (genericCached !== undefined) {
    const cacheHitTokens = genericCached;
    const inputTokens = rawInput !== undefined ? Math.max(rawInput, cacheHitTokens) : cacheHitTokens;
    const cacheMissTokens = Math.max(0, inputTokens - cacheHitTokens);
    return {
      hasCacheMetrics: true,
      cacheHitTokens,
      cacheMissTokens,
      inputTokens,
      outputTokens,
    };
  }

  if (rawInput !== undefined || outputTokens > 0) {
    return {
      hasCacheMetrics: false,
      cacheHitTokens: 0,
      cacheMissTokens: 0,
      inputTokens: rawInput ?? 0,
      outputTokens,
    };
  }

  return null;
}

export interface ExtractedSessionDiagnostics {
  observedEventTypes: string[];
  observedAssistantDataKeys: string[];
  observedAssistantMessageKeys: string[];
  observedUsageKeys: string[];
  compactionEventsObserved: number;
  usageSamples: UsageCacheSample[];
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCacheHitTokens: number;
  totalCacheMissTokens: number;
}

class SessionDiagnosticsAccumulator {
  private readonly eventTypes = new Set<string>();
  private readonly assistantDataKeys = new Set<string>();
  private readonly assistantMsgKeys = new Set<string>();
  private readonly usageKeys = new Set<string>();
  private readonly seenKeys = new Set<string>();
  private readonly seenCompactionIds = new Set<string>();
  private readonly usageSamples: UsageCacheSample[] = [];
  private compactionEventsObserved = 0;
  private totalInputTokens = 0;
  private totalOutputTokens = 0;
  private totalCacheHitTokens = 0;
  private totalCacheMissTokens = 0;
  private cached?: ExtractedSessionDiagnostics;

  ingestRange(events: readonly DshSessionEvent[], startIdx: number, fallbackIso: string): void {
    if (startIdx >= events.length) return;
    this.cached = undefined;

    for (let idx = startIdx; idx < events.length; idx++) {
      const event = events[idx]!;
      if (typeof event.type === 'string' && event.type) {
        this.eventTypes.add(event.type);
        if (isTrueCompactionEvent(event, this.seenCompactionIds)) this.compactionEventsObserved += 1;
      }

      const data = asRecord(event.data);
      const msg = asRecord(data?.message);
      if (event.type === 'assistant/message') {
        if (data) for (const k of Object.keys(data)) this.assistantDataKeys.add(k);
        if (msg) for (const k of Object.keys(msg)) this.assistantMsgKeys.add(k);
      }

      const usageRec = extractUsageRecord(event);
      if (!usageRec) continue;
      collectUsageKeyPaths(usageRec, this.usageKeys);

      const parsed = parseUsageFields(usageRec);
      if (!parsed) continue;

      const dedupeKey =
        typeof data?.turn === 'number' && typeof data?.step === 'number'
          ? `ts:${data.turn}:${data.step}`
          : typeof msg?.id === 'string' && msg.id
            ? `msg:${msg.id}`
            : typeof event.seq === 'number'
              ? `seq:${event.seq}:${event.type}`
              : `idx:${idx}:${event.type}`;
      if (this.seenKeys.has(dedupeKey)) continue;
      this.seenKeys.add(dedupeKey);

      this.totalInputTokens += parsed.inputTokens;
      this.totalOutputTokens += parsed.outputTokens;

      if (!parsed.hasCacheMetrics) continue;

      this.totalCacheHitTokens += parsed.cacheHitTokens;
      this.totalCacheMissTokens += parsed.cacheMissTokens;
      const denom = parsed.cacheHitTokens + parsed.cacheMissTokens;
      const source = asRecord(msg?.source) ?? asRecord(data?.source);
      const at =
        typeof event.time === 'number' && Number.isFinite(event.time)
          ? new Date(event.time).toISOString()
          : typeof event.timestamp === 'string' && event.timestamp
            ? event.timestamp
            : fallbackIso;

      this.usageSamples.push(
        stripUndefined({
          key: dedupeKey,
          at,
          seq: typeof event.seq === 'number' ? event.seq : undefined,
          turn: typeof data?.turn === 'number' ? data.turn : undefined,
          step: typeof data?.step === 'number' ? data.step : undefined,
          provider: typeof source?.provider === 'string' ? source.provider : undefined,
          model: typeof source?.model === 'string' ? source.model : undefined,
          cacheHitTokens: parsed.cacheHitTokens,
          cacheMissTokens: parsed.cacheMissTokens,
          cacheWriteTokens: parsed.cacheWriteTokens,
          inputTokens: parsed.inputTokens,
          outputTokens: parsed.outputTokens,
          hitRate: denom > 0 ? parsed.cacheHitTokens / denom : 0,
        }),
      );
    }
  }

  snapshot(): ExtractedSessionDiagnostics {
    if (!this.cached) {
      this.cached = {
        observedEventTypes: [...this.eventTypes].sort(),
        observedAssistantDataKeys: [...this.assistantDataKeys].sort(),
        observedAssistantMessageKeys: [...this.assistantMsgKeys].sort(),
        observedUsageKeys: [...this.usageKeys].sort(),
        compactionEventsObserved: this.compactionEventsObserved,
        usageSamples: [...this.usageSamples],
        totalInputTokens: this.totalInputTokens,
        totalOutputTokens: this.totalOutputTokens,
        totalCacheHitTokens: this.totalCacheHitTokens,
        totalCacheMissTokens: this.totalCacheMissTokens,
      };
    }
    return this.cached;
  }
}

/**
 * Pure extractor for Master session diagnostics & multi-provider KV cache usage.
 * Captures schema keys (never message text) so real DSH runtime fields can be verified empirically.
 */
export function extractSessionDiagnostics(
  events: readonly DshSessionEvent[],
  fallbackIso: string,
): ExtractedSessionDiagnostics {
  const acc = new SessionDiagnosticsAccumulator();
  acc.ingestRange(events, 0, fallbackIso);
  return acc.snapshot();
}

/**
 * Phase 0 observability tracker for Master prompt evaluation cadence,
 * byte-level prefix mutation rate, and LLM provider KV-cache hit rate.
 */
export class MasterTelemetry {
  private readonly persistPath: string;
  private readonly now: () => Date;

  private promptEvals = 0;
  private promptMutations = 0;
  private staticMutations = 0;
  private dynamicMutations = 0;
  private runsObserved = 0;
  private currentRunId = 0;
  private evalsInCurrentRun = 0;
  private maxEvalsPerRun = 0;
  private lastPromptHash?: string;
  private lastStaticHash?: string;
  private lastDynamicHash?: string;
  private lastEvalAt?: string;
  private triageRuns = 0;
  private triageNoActionCount = 0;
  private triageEscalatedCount = 0;
  private triageErrors = 0;
  private recentPromptEvals: PromptEvalSample[] = [];

  private accumulator = new SessionDiagnosticsAccumulator();
  private ingestedCount = 0;
  private lastEventRef?: DshSessionEvent;
  private lastEventSeq?: number;
  private lastEventTime?: number;
  private diagnostics: ExtractedSessionDiagnostics = this.accumulator.snapshot();

  constructor(stateDir: string, now: () => Date = () => new Date()) {
    this.persistPath = join(stateDir, 'runtime', 'orchestrator', 'kv_telemetry.json');
    this.now = now;
    this.restoreIfPresent();
  }

  private restoreIfPresent(): void {
    if (!existsSync(this.persistPath)) return;
    try {
      const parsed = JSON.parse(readFileSync(this.persistPath, 'utf8')) as Partial<MasterTelemetrySnapshot>;
      if (parsed.summary) {
        this.promptEvals = parsed.summary.promptEvals ?? 0;
        this.promptMutations = parsed.summary.promptMutations ?? 0;
        this.staticMutations = parsed.summary.staticMutations ?? 0;
        this.dynamicMutations = parsed.summary.dynamicMutations ?? 0;
        this.runsObserved = parsed.summary.runsObserved ?? 0;
        this.currentRunId = this.runsObserved;
        this.maxEvalsPerRun = parsed.summary.maxEvalsPerRun ?? 0;
        this.triageRuns = parsed.summary.triageRuns ?? 0;
        this.triageNoActionCount = parsed.summary.triageNoActionCount ?? 0;
        this.triageEscalatedCount = parsed.summary.triageEscalatedCount ?? 0;
        this.triageErrors = parsed.summary.triageErrors ?? 0;
        this.lastEvalAt = parsed.summary.lastEvalAt;
      }
      if (Array.isArray(parsed.recentPromptEvals)) {
        this.recentPromptEvals = parsed.recentPromptEvals.slice(-MAX_RECENT_SAMPLES);
        const last = this.recentPromptEvals[this.recentPromptEvals.length - 1];
        if (last) {
          this.lastPromptHash = last.promptHash;
          this.lastStaticHash = last.staticHash;
          this.lastDynamicHash = last.dynamicHash;
        }
      }
    } catch {
      // Ignore corrupt telemetry cache file; starts fresh cleanly.
    }
  }

  onMasterRunStart(): void {
    this.runsObserved += 1;
    this.currentRunId = this.runsObserved;
    this.evalsInCurrentRun = 0;
  }

  recordTriageOutcome(outcome: 'NO_ACTION' | 'ESCALATE' | 'ERROR'): void {
    this.triageRuns += 1;
    if (outcome === 'NO_ACTION') this.triageNoActionCount += 1;
    else if (outcome === 'ESCALATE') this.triageEscalatedCount += 1;
    else this.triageErrors += 1;
  }

  recordPromptEval(compiled: CompiledMasterContext): PromptEvalSample {
    const at = this.now().toISOString();
    const promptHash = shortHash(compiled.fullPrompt);
    const staticHash = shortHash(compiled.staticPrefix);
    const dynamicHash = shortHash(compiled.dynamicDashboard);

    const hasPrev = this.lastPromptHash !== undefined;
    const changed = hasPrev && promptHash !== this.lastPromptHash;
    const staticChanged = hasPrev && staticHash !== this.lastStaticHash;
    const dynamicChanged = hasPrev && dynamicHash !== this.lastDynamicHash;

    this.promptEvals += 1;
    if (changed) this.promptMutations += 1;
    if (staticChanged) this.staticMutations += 1;
    if (dynamicChanged) this.dynamicMutations += 1;

    if (this.currentRunId > 0) {
      this.evalsInCurrentRun += 1;
      if (this.evalsInCurrentRun > this.maxEvalsPerRun) {
        this.maxEvalsPerRun = this.evalsInCurrentRun;
      }
    }

    this.lastPromptHash = promptHash;
    this.lastStaticHash = staticHash;
    this.lastDynamicHash = dynamicHash;
    this.lastEvalAt = at;

    const sample: PromptEvalSample = {
      at,
      runId: this.currentRunId,
      evalInRun: this.currentRunId > 0 ? this.evalsInCurrentRun : 0,
      promptHash,
      staticHash,
      dynamicHash,
      promptChars: compiled.fullPrompt.length,
      changed,
      staticChanged,
      dynamicChanged,
    };
    this.recentPromptEvals.push(sample);
    if (this.recentPromptEvals.length > MAX_RECENT_SAMPLES) {
      this.recentPromptEvals.splice(0, this.recentPromptEvals.length - MAX_RECENT_SAMPLES);
    }
    return sample;
  }

  ingestSessionEvents(events: readonly DshSessionEvent[]): void {
    const len = events.length;
    const tail = len > 0 ? events[len - 1] : undefined;
    if (
      len === this.ingestedCount &&
      (len === 0 || (tail === this.lastEventRef && tail?.seq === this.lastEventSeq && tail?.time === this.lastEventTime))
    ) {
      return;
    }

    const fallbackIso = this.now().toISOString();
    if (this.ingestedCount > 0 && len > this.ingestedCount) {
      const prevTail = events[this.ingestedCount - 1];
      if (prevTail === this.lastEventRef && prevTail?.seq === this.lastEventSeq && prevTail?.time === this.lastEventTime) {
        this.accumulator.ingestRange(events, this.ingestedCount, fallbackIso);
        this.ingestedCount = len;
        this.lastEventRef = tail;
        this.lastEventSeq = tail?.seq;
        this.lastEventTime = tail?.time;
        this.diagnostics = this.accumulator.snapshot();
        return;
      }
    }

    this.accumulator = new SessionDiagnosticsAccumulator();
    this.accumulator.ingestRange(events, 0, fallbackIso);
    this.ingestedCount = len;
    this.lastEventRef = tail;
    this.lastEventSeq = tail?.seq;
    this.lastEventTime = tail?.time;
    this.diagnostics = this.accumulator.snapshot();
  }

  summary(): MasterTelemetrySummary {
    const denom = this.diagnostics.totalCacheHitTokens + this.diagnostics.totalCacheMissTokens;
    const lastUsage = this.diagnostics.usageSamples[this.diagnostics.usageSamples.length - 1];
    return stripUndefined({
      promptEvals: this.promptEvals,
      promptMutations: this.promptMutations,
      staticMutations: this.staticMutations,
      dynamicMutations: this.dynamicMutations,
      runsObserved: this.runsObserved,
      maxEvalsPerRun: this.maxEvalsPerRun,
      usageSamples: this.diagnostics.usageSamples.length,
      totalCacheHitTokens: this.diagnostics.totalCacheHitTokens,
      totalCacheMissTokens: this.diagnostics.totalCacheMissTokens,
      totalInputTokens: this.diagnostics.totalInputTokens,
      totalOutputTokens: this.diagnostics.totalOutputTokens,
      cacheHitRate: denom > 0 ? this.diagnostics.totalCacheHitTokens / denom : undefined,
      triageRuns: this.triageRuns > 0 ? this.triageRuns : undefined,
      triageNoActionCount: this.triageRuns > 0 ? this.triageNoActionCount : undefined,
      triageEscalatedCount: this.triageRuns > 0 ? this.triageEscalatedCount : undefined,
      triageErrors: this.triageRuns > 0 ? this.triageErrors : undefined,
      lastEvalAt: this.lastEvalAt,
      lastUsageAt: lastUsage?.at,
    });
  }

  snapshot(): MasterTelemetrySnapshot {
    return stripUndefined({
      updatedAt: this.now().toISOString(),
      summary: this.summary(),
      observedEventTypes: this.diagnostics.observedEventTypes,
      observedAssistantDataKeys: this.diagnostics.observedAssistantDataKeys,
      observedAssistantMessageKeys: this.diagnostics.observedAssistantMessageKeys,
      observedUsageKeys: this.diagnostics.observedUsageKeys,
      compactionEventsObserved: this.diagnostics.compactionEventsObserved,
      recentPromptEvals: [...this.recentPromptEvals],
      recentUsageSamples: this.diagnostics.usageSamples.slice(-MAX_RECENT_SAMPLES),
    });
  }

  persist(): void {
    try {
      atomicWriteFile(this.persistPath, JSON.stringify(this.snapshot(), null, 2) + '\n');
    } catch {
      // Telemetry persistence must never interrupt agent runtime.
    }
  }
}
