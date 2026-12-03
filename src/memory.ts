import { DualMemoryStore, projectBoardMetadata } from './dual-memory.ts';
import { normalizeProjectCwd, projectKeyForCwd, type AutopilotStore } from './store.ts';
import type {
  DistilledMemory,
  FormalMemorySnapshot,
  LongTermAuditResult,
  MemoryCandidate,
  MemoryDistillerConfig,
  MemoryFileEntry,
  MemoryFindHit,
  MemoryFindResult,
  MemoryGitCommit,
  MemoryItem,
  MemoryLayer,
  MemoryProposalAction,
  MemoryProposalCard,
  MemorySearchHit,
  MemoryTidyResult,
  RuntimeWriteMode,
  TaskView,
} from './types.ts';

export const MEMORY_SOFT_PRIOR_DISCLAIMER =
  '以下记忆不是必须遵守的硬性约定，只是一种概率比正常高一点的先验可能；一切以用户当前明确指令和现场事实为准。';

const DISTILL_SYSTEM_PROMPT = [
  'You extract durable personal facts and preferences from a completed assistant conversation.',
  'Return strict JSON with optional keys:',
  '  {"profileAdditions": string[], "notes": [{"topic": string, "content": string, "layer"?: "master" | "all-projects" | "project"}]}',
  'Rules:',
  '- Only keep genuinely durable facts, preferences, decisions, or reusable project context.',
  '- Ignore transient chatter, temporary errors, or things already in the current formal memories.',
  '- Never fabricate facts. If nothing is worth remembering long-term, return {"profileAdditions": [], "notes": []}.',
].join('\n');

function layerDisplayName(layer: MemoryLayer, projectCwd?: string): string {
  if (layer === 'master') return '主管层';
  if (layer === 'all-projects') return '所有项目层';
  return projectCwd ? `项目 ${normalizeProjectCwd(projectCwd)}` : '某一个项目层';
}

async function callOpenAiDistiller(
  config: MemoryDistillerConfig,
  input: { taskTitle: string; transcript: string; currentProfile: string },
  fetchImpl: typeof fetch,
): Promise<DistilledMemory | null> {
  const apiKey = config.apiKey ?? (config.apiKeyEnv ? process.env[config.apiKeyEnv] : undefined);
  if (!config.baseUrl || !config.model || !apiKey) return null;

  const url = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const response = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: DISTILL_SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            `Task: ${input.taskTitle}`,
            '',
            'Current formal memory context:',
            input.currentProfile,
            '',
            'New conversation transcript:',
            input.transcript,
          ].join('\n'),
        },
      ],
    }),
  });

  if (!response.ok) return null;
  const body = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const raw = body.choices?.[0]?.message?.content;
  if (!raw) return null;
  return JSON.parse(raw) as DistilledMemory;
}

/**
 * 3-layer memory manager + candidate staging hub.
 * Strict rule: automatic distillation and tool proposals NEVER mutate formal memories directly;
 * everything enters `candidates.json` first and awaits explicit user assignment (and can be demoted back).
 */
export class MemoryManager {
  readonly dual: DualMemoryStore;
  private readonly store: AutopilotStore;
  private readonly config?: MemoryDistillerConfig;
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => Date;
  private readonly processedOffsets = new Map<string, number>();

  constructor(
    store: AutopilotStore,
    config?: MemoryDistillerConfig,
    fetchImpl: typeof fetch = fetch,
    now: () => Date = () => new Date(),
  ) {
    this.store = store;
    this.dual = new DualMemoryStore(store.stateDir);
    this.config = config;
    this.fetchImpl = fetchImpl;
    this.now = now;
  }

  private defaultTargetForLayer(layer: MemoryLayer, projectCwd?: string): string {
    if (layer === 'master') return 'long_term/global/persona.md';
    if (layer === 'project' && projectCwd?.trim()) {
      return `long_term/workspaces/${projectKeyForCwd(projectCwd)}/rules.md`;
    }
    return 'long_term/global/user_profile.md';
  }

  search(query: string, options?: { cwd?: string; includeMaster?: boolean; limit?: number }): MemorySearchHit[] {
    const limit = options?.limit ?? 8;
    const formalHits = this.store.searchFormal(query, options);
    const mdHits = this.dual.searchMarkdownFiles(query, limit);
    const normalizeSnippet = (s: string) => s.replace(/^[-*]\s+/, '').trim().toLowerCase();
    const seen = new Set(formalHits.map((h) => normalizeSnippet(h.snippet)));
    const merged = [...formalHits];
    for (const hit of mdHits) {
      const norm = normalizeSnippet(hit.snippet);
      const alreadyCovered = [...seen].some((existing) => existing === norm || norm.includes(existing) || existing.includes(norm));
      if (!alreadyCovered) {
        seen.add(norm);
        merged.push(hit);
      }
    }
    return merged.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  /**
   * Unified L0 index + L1 scoped search for `autopilot_memory_find`.
   * Supports directory browsing (no query) and scoped keyword search across `long_term/`, `runtime/`, and legacy formal items.
   */
  find(options?: {
    query?: string;
    track?: 'long_term' | 'runtime' | 'all';
    workspaceId?: string;
    workerCwd?: string;
    includeMaster?: boolean;
    updatedWithinDays?: number;
    limit?: number;
  }): MemoryFindResult {
    const allowedWorkspaceKey = options?.workerCwd ? projectKeyForCwd(options.workerCwd) : undefined;
    const resolvedWsId = options?.workspaceId?.trim()
      ? options.workspaceId.includes('/') || options.workspaceId.startsWith('~')
        ? projectKeyForCwd(options.workspaceId)
        : options.workspaceId.trim()
      : undefined;

    const mdRes = this.dual.findMarkdown({
      query: options?.query,
      track: options?.track,
      workspaceId: resolvedWsId,
      allowedWorkspaceKey,
      updatedWithinDays: options?.updatedWithinDays,
      limit: options?.limit,
      nowMs: this.now().getTime(),
    });

    if (mdRes.mode === 'index' || options?.track === 'runtime' || !options?.query?.trim()) {
      return mdRes;
    }

    const limit = Math.max(1, Math.min(30, options.limit ?? 8));
    const formalHits = this.store.searchFormal(options.query, {
      cwd: options.workerCwd,
      includeMaster: options.includeMaster,
      limit,
    });
    const merged: MemoryFindHit[] = [...(mdRes.hits ?? [])];
    const seen = new Set(merged.map((h) => h.snippet.replace(/^[-*]\s+/, '').trim().toLowerCase()));
    for (const fh of formalHits) {
      const norm = fh.snippet.replace(/^[-*]\s+/, '').trim().toLowerCase();
      if ([...seen].some((s) => s === norm || s.includes(norm) || norm.includes(s))) continue;
      seen.add(norm);
      merged.push({
        relPath: fh.path,
        track: 'formal',
        scope: fh.layer === 'project' ? 'workspace' : 'global',
        ...(fh.projectCwd ? { workspaceId: projectKeyForCwd(fh.projectCwd) } : {}),
        title: fh.title,
        score: fh.score,
        snippet: fh.snippet,
      });
    }

    return {
      mode: 'search',
      totalScanned: mdRes.totalScanned,
      hits: merged.sort((a, b) => b.score - a.score).slice(0, limit),
    };
  }

  writeRuntimeMarkdown(
    relPath: string,
    content: string,
    options?: { mode?: RuntimeWriteMode; section?: string },
  ): { relPath: string; absPath: string; updatedAt: string } {
    return this.dual.writeRuntimeMarkdown(relPath, content, options);
  }

  /* -------------------- Dual-Track .md Index & Proposals ------------------ */

  listMarkdownIndex(): MemoryFileEntry[] {
    return this.dual.listMarkdownIndex();
  }

  readMarkdownFile(relPath: string): { relPath: string; absPath: string; content: string; updatedAt: string } | undefined {
    return this.dual.readMarkdownFile(relPath);
  }

  writeMarkdownFile(
    relPath: string,
    content: string,
    commitMessage?: string,
  ): { relPath: string; absPath: string; updatedAt: string; committed?: boolean; commitHash?: string } {
    return this.dual.writeMarkdownFile(relPath, content, commitMessage);
  }

  listGitHistory(limit = 20): MemoryGitCommit[] {
    return this.dual.listGitHistory(limit);
  }

  listGitHistoryAsync(limit = 20): Promise<MemoryGitCommit[]> {
    return this.dual.listGitHistoryAsync(limit);
  }

  auditLongTerm(): LongTermAuditResult {
    return this.dual.auditLongTermDirtyState(this.now().toISOString());
  }

  auditLongTermAsync(): Promise<LongTermAuditResult> {
    return this.dual.auditLongTermDirtyStateAsync(this.now().toISOString());
  }

  revertLongTermDirty(): LongTermAuditResult {
    return this.dual.revertLongTermDirty(this.now().toISOString());
  }

  acknowledgeLongTermDirty(message?: string): { committed: boolean; commitHash?: string; audit: LongTermAuditResult } {
    return this.dual.acknowledgeLongTermDirty(message, this.now().toISOString());
  }

  syncWorkspaceBoardHeader(cwd: string, openTasksInWorkspace: readonly TaskView[]): boolean {
    const wsKey = projectKeyForCwd(cwd);
    const meta = projectBoardMetadata(wsKey, openTasksInWorkspace);
    return this.dual.syncWorkspaceBoardHeader(wsKey, meta);
  }

  writeWorkspaceBoardNarrative(cwd: string, narrativeBody: string, openTasksInWorkspace: readonly TaskView[]): string {
    const wsKey = projectKeyForCwd(cwd);
    const meta = projectBoardMetadata(wsKey, openTasksInWorkspace);
    return this.dual.writeWorkspaceBoardNarrative(wsKey, narrativeBody, meta);
  }

  listProposals(bucket: 'pending' | 'archived' = 'pending', limit?: number): MemoryProposalCard[] {
    return this.dual.listProposals(bucket, limit);
  }

  createProposal(input: {
    candidateId?: string;
    sourceSession: string;
    suggestedTarget: string;
    suggestedSection?: string;
    action?: MemoryProposalAction;
    content: string;
    evidence?: string;
  }): MemoryProposalCard {
    return this.dual.createProposal({ ...input, createdAt: this.now().toISOString() });
  }

  approveProposal(
    candidateId: string,
    overrides?: {
      target?: string;
      section?: string;
      action?: MemoryProposalAction;
      content?: string;
    },
  ): { card: MemoryProposalCard; target: string; committed?: boolean; commitHash?: string } {
    const result = this.dual.approveProposal(candidateId, overrides);
    this.store.removeCandidate(candidateId);
    return result;
  }

  rejectProposal(candidateId: string): MemoryProposalCard {
    const archived = this.dual.rejectProposal(candidateId);
    this.store.removeCandidate(candidateId);
    return archived;
  }

  /** Magpie-style "Tidy now": deduplicates pending proposals/candidates and refreshes FileMemoCache. */
  tidyMemories(): MemoryTidyResult {
    this.dual.cache.invalidate();
    const pending = this.dual.listProposals('pending');
    const seen = new Set<string>();
    let deduplicatedCandidates = 0;
    for (const card of pending) {
      const key = card.content.trim().toLowerCase();
      if (seen.has(key)) {
        this.dual.rejectProposal(card.candidateId);
        this.store.removeCandidate(card.candidateId);
        deduplicatedCandidates += 1;
      } else {
        seen.add(key);
      }
    }
    const scannedFiles = this.dual.listMarkdownIndex().length;
    return { deduplicatedCandidates, scannedFiles };
  }

  /* ----------------------- Candidate Staging Actions ---------------------- */

  listCandidates(): MemoryCandidate[] {
    return this.store.listCandidates();
  }

  proposeCandidate(input: {
    content: string;
    source: string;
    suggestedLayer?: MemoryLayer;
    suggestedProject?: string;
    suggestedTarget?: string;
    suggestedSection?: string;
    action?: MemoryProposalAction;
    evidence?: string;
  }): { candidate: MemoryCandidate; card?: MemoryProposalCard; deduplicated: boolean } {
    const content = input.content.trim();
    if (!content) throw new Error('Memory candidate content must be non-empty');
    const suggestedLayer: MemoryLayer = input.suggestedLayer ?? (input.suggestedProject ? 'project' : 'all-projects');
    const target = input.suggestedTarget?.trim()
      ? this.dual.resolveAllowedMarkdownPath(input.suggestedTarget.trim(), ['long_term']).relPath
      : this.defaultTargetForLayer(suggestedLayer, input.suggestedProject);
    const res = this.store.addCandidate({
      content,
      source: input.source,
      suggestedLayer,
      suggestedProject: input.suggestedProject,
      createdAt: this.now().toISOString(),
    });
    if (!res.deduplicated) {
      const card = this.dual.createProposal({
        candidateId: res.candidate.id,
        sourceSession: input.source,
        suggestedTarget: target,
        suggestedSection: input.suggestedSection,
        action: input.action ?? 'append',
        content,
        evidence: input.evidence,
        createdAt: res.candidate.createdAt,
      });
      return { ...res, card };
    }
    return res;
  }

  promoteCandidate(
    candidateId: string,
    target: { layer: MemoryLayer; projectCwd?: string; content?: string },
  ): { item: MemoryItem; candidate: MemoryCandidate } {
    const candidate = this.store.listCandidates().find((c) => c.id === candidateId);
    if (!candidate) throw new Error(`Memory candidate not found: ${candidateId}`);

    const projectCwd = target.layer === 'project' ? target.projectCwd ?? candidate.suggestedProject : undefined;
    if (target.layer === 'project' && !projectCwd?.trim()) {
      throw new Error('projectCwd is required when promoting candidate to project layer');
    }

    const content = target.content?.trim() || candidate.content;
    const removed = this.store.removeCandidate(candidateId);
    if (!removed) throw new Error(`Memory candidate not found: ${candidateId}`);

    try {
      const item = this.store.addFormalItem(target.layer, content, this.now().toISOString(), projectCwd);
      try {
        this.dual.approveProposal(candidateId, {
          target: this.defaultTargetForLayer(target.layer, projectCwd),
          content,
        });
      } catch {
        // Legacy candidate without a matching inbox/pending card is fine.
      }
      return { item, candidate: removed };
    } catch (error) {
      // Roll back candidate removal if formal write fails.
      this.store.addCandidate(removed);
      throw error;
    }
  }

  dropCandidate(candidateId: string): MemoryCandidate | undefined {
    const removed = this.store.removeCandidate(candidateId);
    try {
      this.dual.rejectProposal(candidateId);
    } catch {
      // Ignore if no matching proposal card exists.
    }
    return removed;
  }

  /* ------------------------- Formal Layer Actions ------------------------- */

  listFormal(): FormalMemorySnapshot {
    return this.store.listFormalMemories();
  }

  addFormal(input: { layer: MemoryLayer; projectCwd?: string; content: string }): MemoryItem {
    const trimmed = input.content.trim();
    if (!trimmed) throw new Error('Memory content must be non-empty');
    return this.store.addFormalItem(input.layer, trimmed, this.now().toISOString(), input.projectCwd);
  }

  updateFormal(input: { layer: MemoryLayer; projectCwd?: string; id: string; content: string }): MemoryItem | undefined {
    const trimmed = input.content.trim();
    if (!trimmed) throw new Error('Memory content must be non-empty');
    return this.store.updateFormalItem(input.layer, input.id, trimmed, this.now().toISOString(), input.projectCwd);
  }

  deleteFormal(input: { layer: MemoryLayer; projectCwd?: string; id: string }): MemoryItem | undefined {
    return this.store.deleteFormalItem(input.layer, input.id, input.projectCwd);
  }

  /** Moves an active formal memory item back into candidates.json for re-editing or layer reassignment. */
  demoteToCandidate(input: {
    layer: MemoryLayer;
    projectCwd?: string;
    id: string;
  }): { candidate: MemoryCandidate; removed: MemoryItem } {
    const removed = this.store.deleteFormalItem(input.layer, input.id, input.projectCwd);
    if (!removed) throw new Error(`Formal memory item not found: ${input.id}`);

    try {
      const { candidate } = this.store.addCandidate({
        content: removed.content,
        source: `从「${layerDisplayName(input.layer, input.projectCwd)}」正式记忆退回候选区`,
        suggestedLayer: input.layer,
        suggestedProject: input.layer === 'project' ? input.projectCwd : undefined,
        createdAt: this.now().toISOString(),
      });
      return { candidate, removed };
    } catch (error) {
      this.store.addFormalItem(input.layer, removed.content, removed.updatedAt, input.projectCwd);
      throw error;
    }
  }

  /* -------------------- Context Building (Soft-Prior) --------------------- */

  buildContextMemoryBlock(role: 'master' | 'worker', cwd?: string): string {
    const lines: string[] = [
      `> ${MEMORY_SOFT_PRIOR_DISCLAIMER}`,
      '',
    ];

    const globalMd = this.dual.readGlobalStaticFiles();

    if (role === 'master') {
      const masterItems = this.store.listLayerItems('master');
      const allProjectItems = this.store.listLayerItems('all-projects');

      if (globalMd.persona) {
        lines.push('### long_term/global/persona.md', globalMd.persona, '');
      }
      if (globalMd.userProfile) {
        lines.push('### long_term/global/user_profile.md', globalMd.userProfile, '');
      }
      if (globalMd.proactivePolicy) {
        lines.push('### long_term/global/proactive_policy.md', globalMd.proactivePolicy, '');
      }
      if (masterItems.length) {
        lines.push('### 主管层记忆（仅作软先验参考）');
        lines.push(masterItems.map((i) => `- ${i.content}`).join('\n'));
        lines.push('');
      }
      if (allProjectItems.length) {
        lines.push('### 所有项目通用记忆（仅作软先验参考）');
        lines.push(allProjectItems.map((i) => `- ${i.content}`).join('\n'));
      }
      return lines.join('\n').trim();
    }

    const allProjectItems = this.store.listLayerItems('all-projects');
    const normalizedCwd = cwd ? normalizeProjectCwd(cwd) : undefined;
    const projectItems = normalizedCwd ? this.store.listLayerItems('project', normalizedCwd) : [];
    const wsRules = normalizedCwd ? this.dual.readWorkspaceLongTermRules(projectKeyForCwd(normalizedCwd)) : '';

    if (globalMd.userProfile) {
      lines.push('### long_term/global/user_profile.md', globalMd.userProfile, '');
    }
    if (allProjectItems.length) {
      lines.push('### 所有项目通用记忆（仅作软先验参考）');
      lines.push(allProjectItems.map((i) => `- ${i.content}`).join('\n'));
    }
    if (normalizedCwd) {
      lines.push('');
      lines.push(`### 当前项目记忆：${normalizedCwd}（仅作软先验参考）`);
      if (wsRules) lines.push(wsRules);
      if (projectItems.length) {
        lines.push(projectItems.map((i) => `- ${i.content}`).join('\n'));
      } else if (!wsRules) {
        lines.push('- （暂无）');
      }
    }
    return lines.join('\n').trim();
  }

  /* ---------------------- Candidate-Only Distillation --------------------- */

  /** True when an external OpenAI-compatible or custom in-process distiller is configured & ready. */
  hasExternalDistiller(): boolean {
    if (!this.config?.enabled) return false;
    if (this.config.distill) return true;
    const apiKey = this.config.apiKey ?? (this.config.apiKeyEnv ? process.env[this.config.apiKeyEnv] : undefined);
    return Boolean(this.config.baseUrl && this.config.model && apiKey);
  }

  /**
   * Distills newly added turns from a session into the candidate staging area ONLY.
   * Never writes directly into any formal layer (zero silent pollution).
   */
  async distillTranscript(
    sessionId: string,
    taskTitle: string,
    turns: Array<{ role: string; text: string }>,
    options?: { cwd?: string; isMaster?: boolean },
  ): Promise<{ distilled: boolean; candidatesAdded: number }> {
    if (!this.config?.enabled) {
      return { distilled: false, candidatesAdded: 0 };
    }
    const prevOffset = this.processedOffsets.get(sessionId) ?? 0;
    if (turns.length <= prevOffset) {
      return { distilled: false, candidatesAdded: 0 };
    }

    const delta = turns.slice(prevOffset);
    this.processedOffsets.set(sessionId, turns.length);
    const transcript = delta.map((item) => `[${item.role}] ${item.text}`).join('\n');
    if (transcript.trim().length < 20) {
      return { distilled: false, candidatesAdded: 0 };
    }

    const input = {
      taskTitle,
      transcript,
      currentProfile: this.buildContextMemoryBlock(options?.isMaster ? 'master' : 'worker', options?.cwd),
    };

    const result = this.config.distill
      ? await this.config.distill(input)
      : await callOpenAiDistiller(this.config, input, this.fetchImpl);

    if (!result) {
      return { distilled: false, candidatesAdded: 0 };
    }

    let candidatesAdded = 0;
    const defaultLayer: MemoryLayer = options?.isMaster ? 'master' : options?.cwd ? 'project' : 'all-projects';

    for (const bullet of result.profileAdditions ?? []) {
      const cleaned = bullet.trim();
      if (!cleaned) continue;
      const { deduplicated } = this.proposeCandidate({
        content: cleaned,
        source: `来自任务「${taskTitle}」自动提炼`,
        suggestedLayer: options?.isMaster ? 'master' : 'all-projects',
        suggestedProject: options?.cwd,
      });
      if (!deduplicated) candidatesAdded++;
    }

    for (const note of result.notes ?? []) {
      const content = note.content?.trim();
      if (!content) continue;
      const formatted = note.topic?.trim() ? `${note.topic.trim()}：${content}` : content;
      const { deduplicated } = this.proposeCandidate({
        content: formatted,
        source: `来自任务「${taskTitle}」自动提炼`,
        suggestedLayer: note.layer ?? defaultLayer,
        suggestedProject: options?.cwd,
      });
      if (!deduplicated) candidatesAdded++;
    }

    return { distilled: true, candidatesAdded };
  }
}
