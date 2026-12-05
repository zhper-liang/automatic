import { join } from 'node:path';
import { withFileLock } from './filememo.ts';
import { appendItem, itemBlocks, makeItem, renderItem } from './memory-items.ts';
import { DualMemoryStore, projectBoardMetadata } from './dual-memory.ts';
import { DEFAULT_MEMORY_PROPOSAL_COOLDOWN_MINUTES, normalizeProjectCwd, projectKeyForCwd, type AutopilotStore } from './store.ts';
import type {
  DistilledMemory,
  FormalMemorySnapshot,
  LongTermAuditResult,
  MemoryCandidate,
  MemoryDistillerConfig,
  MemoryFileEntry,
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

  if (!response.ok) throw new Error(`Memory distiller HTTP ${response.status}: ${await response.text()}`);
  const body = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const raw = body.choices?.[0]?.message?.content;
  if (!raw) throw new Error('Missing content in memory distiller response');
  return JSON.parse(raw) as DistilledMemory;
}

function normalizeMemoryText(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
}

function bigrams(text: string): Set<string> {
  const chars = [...text];
  return new Set(chars.length < 2 ? chars : chars.slice(1).map((ch, i) => chars[i] + ch));
}

function jaccard(a: Set<string>, b: Set<string>): number {
  let overlap = 0;
  for (const gram of a) if (b.has(gram)) overlap++;
  return overlap / (a.size + b.size - overlap || 1);
}

export class MemoryManager {
  readonly dual: DualMemoryStore;
  private readonly store: AutopilotStore;
  private readonly config?: MemoryDistillerConfig;
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => Date;
  private formalCache?: { value: FormalMemorySnapshot; expiresAt: number };
  private candidatesCache?: { value: MemoryCandidate[]; expiresAt: number };
  private readonly lastProposalAtBySession = new Map<string, number>();
  private readonly lastAutoDistillAtBySession = new Map<string, number>();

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

  invalidateViewCache(): void {
    this.formalCache = undefined;
    this.candidatesCache = undefined;
  }

  private defaultTargetForLayer(layer: MemoryLayer, projectCwd?: string): string {
    if (layer === 'master') return 'long_term/global/persona.md';
    if (layer === 'project' && projectCwd?.trim()) {
      return `long_term/workspaces/${projectKeyForCwd(projectCwd)}/rules.md`;
    }
    if (layer === 'project') throw new Error('projectCwd is required for project layer');
    return 'long_term/global/user_profile.md';
  }

  search(query: string, options?: { cwd?: string; includeMaster?: boolean; limit?: number }): MemorySearchHit[] {
    const result = this.find({ query, workerCwd: options?.cwd, limit: options?.limit, track: 'long_term', includeMaster: options?.includeMaster });
    return (result.hits ?? []).map(hit => ({
      path: hit.relPath, slug: hit.relPath, title: hit.title, score: hit.score, snippet: hit.snippet,
    }));
  }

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

    return this.dual.findMarkdown({
      includeMaster: options?.includeMaster,
      query: options?.query,
      track: options?.track,
      workspaceId: resolvedWsId,
      allowedWorkspaceKey,
      updatedWithinDays: options?.updatedWithinDays,
      limit: options?.limit,
      nowMs: this.now().getTime(),
    });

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
    const res = this.dual.writeMarkdownFile(relPath, content, commitMessage);
    this.invalidateViewCache();
    return res;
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

  auditLongTermAsync(options?: { force?: boolean }): Promise<LongTermAuditResult> {
    return this.dual.auditLongTermDirtyStateAsync(this.now().toISOString(), options);
  }

  revertLongTermDirty(): LongTermAuditResult {
    const res = this.dual.revertLongTermDirty(this.now().toISOString());
    this.invalidateViewCache();
    return res;
  }

  acknowledgeLongTermDirty(message?: string): { committed: boolean; commitHash?: string; audit: LongTermAuditResult } {
    const res = this.dual.acknowledgeLongTermDirty(message, this.now().toISOString());
    this.invalidateViewCache();
    return res;
  }

  ensureWorkspaceBoard(cwd: string, openTasksInWorkspace: readonly TaskView[]): boolean {
    const wsKey = projectKeyForCwd(cwd);
    const meta = projectBoardMetadata(wsKey, openTasksInWorkspace);
    return this.dual.ensureWorkspaceBoard(wsKey, meta);
  }

  ensureWorkspaceScaffold(
    workspaces: ReadonlyArray<{ cwd: string; openTasks: readonly TaskView[] }>,
  ): { createdFiles: string[]; committed?: boolean; commitHash?: string } {
    const mapped = workspaces.map(({ cwd, openTasks }) => {
      const wsKey = projectKeyForCwd(cwd);
      return { wsKey, meta: projectBoardMetadata(wsKey, openTasks) };
    });
    const res = this.dual.ensureWorkspaceScaffold(mapped);
    if (res.createdFiles.length > 0) this.invalidateViewCache();
    return res;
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
    const card = this.dual.createProposal({ ...input, createdAt: this.now().toISOString() });
    this.candidatesCache = undefined;
    return card;
  }

  approveProposal(candidateId: string, overrides?: Parameters<DualMemoryStore['approveProposal']>[1]) {
    const res = this.dual.approveProposal(candidateId, overrides);
    this.invalidateViewCache();
    return res;
  }

  rejectProposal(candidateId: string): MemoryProposalCard {
    const card = this.dual.rejectProposal(candidateId);
    this.candidatesCache = undefined;
    return card;
  }

  restoreArchivedProposal(candidateId: string): MemoryProposalCard {
    const card = this.dual.restoreArchivedProposal(candidateId);
    this.candidatesCache = undefined;
    return card;
  }

  deleteMarkdownFile(path: string) {
    const res = this.dual.deleteMarkdownFile(path);
    this.invalidateViewCache();
    return res;
  }
  renameMarkdownFile(from: string, to: string) {
    const res = this.dual.renameMarkdownFile(from, to);
    this.invalidateViewCache();
    return res;
  }
  getGitCommitDiff(hash: string) { return this.dual.getGitCommitDiff(hash); }
  revertLongTermToCommit(hash: string, relPath?: string) {
    const res = this.dual.revertLongTermToCommit(hash, relPath);
    this.invalidateViewCache();
    return res;
  }

  tidyMemories(): MemoryTidyResult {
    this.dual.cache.invalidate();
    this.invalidateViewCache();
    const seen = new Map<string, Set<string>[]>();
    const exactTexts = new Set<string>();
    const files = this.dual.listMarkdownIndex();
    const report: MemoryTidyResult = { deduplicatedCandidates: 0, scannedFiles: files.length,
      exactDuplicates: 0, similarDuplicates: 0, alreadyInTarget: 0, runtimeWarnings: [] };
    for (const card of this.listProposals('pending').sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
      const key = JSON.stringify([card.suggestedTarget, card.suggestedSection, card.action]);
      const previous = seen.get(key) ?? [];
      const text = normalizeMemoryText(card.content);
      const grams = bigrams(text);
      const document = normalizeMemoryText(this.readMarkdownFile(card.suggestedTarget)?.content ?? '');
      if (document.includes(text)) report.alreadyInTarget++;
      else if (exactTexts.has(JSON.stringify([key, text]))) report.exactDuplicates++;
      else if (previous.some(p => jaccard(p, grams) >= 0.82)) report.similarDuplicates++;
      else {
        previous.push(grams);
        exactTexts.add(JSON.stringify([key, text]));
        seen.set(key, previous);
        continue;
      }
      exactTexts.add(JSON.stringify([key, text]));
      this.rejectProposal(card.candidateId);
      report.deduplicatedCandidates++;
    }
    const openTasks = this.store.listTasks({ status: 'open' });
    for (const file of files.filter(f => f.track === 'runtime')) {
      const limit = file.relPath.endsWith('/board.md') ? 1600 :
        file.relPath === 'runtime/orchestrator/dispatch_state.md' ? 2400 : undefined;
      if (limit && file.charCount > limit) report.runtimeWarnings.push(`${file.relPath} 超出预算（${file.charCount}/${limit} 字）`);
      const plan = /\/plans\/([^/]+)\.md$/.exec(file.relPath);
      const taskIds = plan ? [plan[1]] : file.relPath.endsWith('/scratchpad.md')
        ? (file.headings ?? []).flatMap(h => /^\[([^\]]+)\]/.exec(h)?.slice(1) ?? []) : [];
      for (const taskId of taskIds) {
        if (!openTasks.some(t => t.id === taskId && t.cwd && projectKeyForCwd(t.cwd) === file.workspaceId)) {
          report.runtimeWarnings.push(`${file.relPath} 孤儿草稿（${taskId}）`);
        }
      }
    }
    return report;
  }

  private toCandidate(card: MemoryProposalCard): MemoryCandidate {
    const suggestedLayer: MemoryLayer = card.suggestedTarget === 'long_term/global/persona.md' ? 'master'
      : card.suggestedTarget.startsWith('long_term/workspaces/') ? 'project' : 'all-projects';
    return { id: card.candidateId, source: card.sourceSession, content: card.content, createdAt: card.createdAt,
      suggestedLayer, ...(card.suggestedProject ? { suggestedProject: card.suggestedProject } : {}) };
  }

  listCandidates(): MemoryCandidate[] {
    const nowMs = Date.now();
    if (this.candidatesCache && nowMs < this.candidatesCache.expiresAt) {
      return this.candidatesCache.value;
    }
    const value = this.listProposals('pending').map(card => this.toCandidate(card));
    this.candidatesCache = { value, expiresAt: nowMs + 1_500 };
    return value;
  }

  proposeCandidate(input: {
    content: string; source: string; suggestedLayer?: MemoryLayer; suggestedProject?: string;
    suggestedTarget?: string; suggestedSection?: string; action?: MemoryProposalAction; evidence?: string;
  }): { candidate: MemoryCandidate; card: MemoryProposalCard; deduplicated: boolean } {
    const content = input.content.trim();
    if (!content) throw new Error('Memory candidate content must be non-empty');
    const layer = input.suggestedLayer ?? (input.suggestedProject ? 'project' : 'all-projects');
    const target = this.dual.resolveAllowedMarkdownPath(input.suggestedTarget || this.defaultTargetForLayer(layer, input.suggestedProject), ['long_term']).relPath;
    const action = input.action ?? 'append';
    const section = input.suggestedSection?.trim() || undefined;
    const normalized = normalizeMemoryText(content);
    const grams = bigrams(normalized);
    return withFileLock(join(this.dual.inboxDir, '.propose.lock'), () => {
      const matching = this.listProposals('pending').find((card) => {
        if (card.suggestedTarget !== target || card.action !== action || card.suggestedSection !== section) return false;
        const cardNorm = normalizeMemoryText(card.content);
        if (cardNorm === normalized) return true;
        return normalized.length >= 12 && jaccard(bigrams(cardNorm), grams) >= 0.82;
      });
      const card = matching ?? this.dual.createProposal({
        sourceSession: input.source, suggestedTarget: target, suggestedProject: input.suggestedProject,
        suggestedSection: section, action, content, evidence: input.evidence, createdAt: this.now().toISOString(),
      });
      if (!matching) this.candidatesCache = undefined;
      return { candidate: this.toCandidate(card), card, deduplicated: Boolean(matching) };
    });
  }

  /**
   * Guarded proposal entry point for Agent tool calls (`autopilot_memory_propose`):
   * prevents instant/frequent proposal spam via target-already-present checks, rejected-history
   * checks, near-duplicate collapsing, and per-session cooldown throttling.
   */
  proposeFromAgent(input: {
    sessionId?: string;
    role: 'master' | 'worker' | 'distill' | 'consolidate';
    content: string;
    source: string;
    suggestedLayer?: MemoryLayer;
    suggestedProject?: string;
    suggestedTarget?: string;
    suggestedSection?: string;
    action?: MemoryProposalAction;
    evidence?: string;
  }): {
    queuedInCandidates: boolean;
    deduplicated?: boolean;
    throttled?: boolean;
    retryAfterSeconds?: number;
    skipped?: 'already_in_long_term' | 'previously_rejected';
    note?: string;
    candidate?: MemoryCandidate;
    card?: MemoryProposalCard;
  } {
    const content = input.content.trim();
    if (!content) throw new Error('Memory candidate content must be non-empty');
    const layer = input.suggestedLayer ?? (input.suggestedProject ? 'project' : 'all-projects');
    const target = this.dual.resolveAllowedMarkdownPath(
      input.suggestedTarget || this.defaultTargetForLayer(layer, input.suggestedProject),
      ['long_term'],
    ).relPath;
    const action = input.action ?? 'append';
    const section = input.suggestedSection?.trim() || undefined;
    const normalized = normalizeMemoryText(content);
    const grams = bigrams(normalized);
    const isProfileGeneration = action === 'new_file' && target.endsWith('/profile.md');
    const isInteractive = input.role === 'master' || input.role === 'worker';

    if (action === 'append' && normalized.length >= 8) {
      const existingDoc = normalizeMemoryText(this.readMarkdownFile(target)?.content ?? '');
      if (existingDoc.includes(normalized)) {
        return {
          queuedInCandidates: false,
          skipped: 'already_in_long_term',
          note: '目标长期记忆文件已包含相同内容，无需重复提案。',
        };
      }
    }

    const pendingMatch = this.listProposals('pending').find((card) => {
      if (card.suggestedTarget !== target) return false;
      const cardNorm = normalizeMemoryText(card.content);
      if (cardNorm === normalized) return true;
      return normalized.length >= 12 && jaccard(bigrams(cardNorm), grams) >= 0.8;
    });
    if (pendingMatch) {
      return {
        queuedInCandidates: true,
        deduplicated: true,
        candidate: this.toCandidate(pendingMatch),
        card: pendingMatch,
        note: '待审区已有相同或高度相似的提案，已自动去重。',
      };
    }

    if (input.role !== 'consolidate' && !isProfileGeneration) {
      const rejectedMatch = this.listProposals('archived', 50).find((card) => {
        if (card.status !== 'rejected' || card.suggestedTarget !== target) return false;
        const cardNorm = normalizeMemoryText(card.content);
        if (cardNorm === normalized) return true;
        return normalized.length >= 12 && jaccard(bigrams(cardNorm), grams) >= 0.85;
      });
      if (rejectedMatch) {
        return {
          queuedInCandidates: false,
          skipped: 'previously_rejected',
          note: '用户先前已拒绝过相同或高度相似的提案，跳过重复提交。',
        };
      }
    }

    const cooldownMinutes =
      this.store.readSettings().memoryProposalCooldownMinutes ?? DEFAULT_MEMORY_PROPOSAL_COOLDOWN_MINUTES;
    if (isInteractive && !isProfileGeneration && input.sessionId && cooldownMinutes > 0) {
      const nowMs = this.now().getTime();
      const cooldownMs = cooldownMinutes * 60_000;
      const lastAt = this.lastProposalAtBySession.get(input.sessionId);
      if (lastAt !== undefined && nowMs - lastAt < cooldownMs) {
        const retryAfterSeconds = Math.max(1, Math.ceil((cooldownMs - (nowMs - lastAt)) / 1000));
        return {
          queuedInCandidates: false,
          throttled: true,
          retryAfterSeconds,
          note: `本会话刚刚提交过记忆提案，为避免高频刷屏已触发冷却（剩余 ${retryAfterSeconds} 秒）；请先将零散结论记入 runtime/ 工作笔记，稍后再合并提议。`,
        };
      }
    }

    const { candidate, card, deduplicated } = this.proposeCandidate({
      content,
      source: input.source,
      suggestedLayer: layer,
      suggestedProject: input.suggestedProject,
      suggestedTarget: target,
      suggestedSection: section,
      action,
      evidence: input.evidence,
    });
    if (!deduplicated && isInteractive && !isProfileGeneration && input.sessionId) {
      this.lastProposalAtBySession.set(input.sessionId, this.now().getTime());
    }
    return {
      queuedInCandidates: true,
      deduplicated,
      candidate,
      card,
    };
  }

  /** Prevents back-to-back idle auto-distillation from firing on every rapid turn. */
  shouldAutoDistillOnIdle(sessionId: string): boolean {
    const cooldownMinutes =
      this.store.readSettings().memoryProposalCooldownMinutes ?? DEFAULT_MEMORY_PROPOSAL_COOLDOWN_MINUTES;
    if (cooldownMinutes <= 0) return true;
    const lastAt = this.lastAutoDistillAtBySession.get(sessionId);
    if (lastAt === undefined) return true;
    return this.now().getTime() - lastAt >= cooldownMinutes * 60_000;
  }

  markAutoDistilled(sessionId: string): void {
    this.lastAutoDistillAtBySession.set(sessionId, this.now().getTime());
  }

  promoteCandidate(candidateId: string, target: { layer: MemoryLayer; projectCwd?: string; content?: string }) {
    const candidate = this.listCandidates().find(c => c.id === candidateId);
    if (!candidate) throw new Error(`Memory candidate not found: ${candidateId}`);
    const projectCwd = target.projectCwd ?? candidate.suggestedProject;
    const item = this.addFormal({ layer: target.layer, projectCwd, content: target.content?.trim() || candidate.content });
    this.dual.archiveProposal(candidateId, 'approved', { suggestedTarget: this.defaultTargetForLayer(target.layer, projectCwd), content: item.content });
    return { item, candidate };
  }

  dropCandidate(candidateId: string): MemoryCandidate | undefined {
    const candidate = this.listCandidates().find(c => c.id === candidateId);
    if (candidate) this.rejectProposal(candidateId);
    return candidate;
  }

  listFormal(): FormalMemorySnapshot {
    const nowMs = Date.now();
    if (this.formalCache && nowMs < this.formalCache.expiresAt) {
      return this.formalCache.value;
    }
    const items = (path: string) => itemBlocks(this.readMarkdownFile(path)?.content ?? '').map(b => b.item);
    const projects = this.dual.listMarkdownIndex('long_term').flatMap(file => {
      if (!file.workspaceId || file.relPath !== `long_term/workspaces/${file.workspaceId}/rules.md`) return [];
      const content = this.readMarkdownFile(file.relPath)!.content;
      const encodedCwd = /^<!-- project-cwd (\S+) -->$/m.exec(content)?.[1];
      return [{ key: file.workspaceId, cwd: encodedCwd ? decodeURIComponent(encodedCwd) : file.workspaceId,
        items: itemBlocks(content).map(b => b.item) }];
    });
    const value = { master: items(this.defaultTargetForLayer('master')), allProjects: items(this.defaultTargetForLayer('all-projects')), projects };
    this.formalCache = { value, expiresAt: nowMs + 2_000 };
    return value;
  }

  addFormal(input: { layer: MemoryLayer; projectCwd?: string; content: string }): MemoryItem {
    const path = this.defaultTargetForLayer(input.layer, input.projectCwd);
    let document = this.readMarkdownFile(path)?.content ?? '';
    const item = makeItem(input.content, this.now().toISOString());
    const existing = itemBlocks(document).find(b => normalizeMemoryText(b.item.content) === normalizeMemoryText(item.content));
    if (existing) return existing.item;
    if (input.layer === 'project' && input.projectCwd && !/^<!-- project-cwd /m.test(document)) {
      document += `\n<!-- project-cwd ${encodeURIComponent(normalizeProjectCwd(input.projectCwd))} -->\n`;
    }
    this.writeMarkdownFile(path, appendItem(document, item));
    return item;
  }

  private editFormal(input: { layer: MemoryLayer; projectCwd?: string; id: string }, content?: string): MemoryItem | undefined {
    const path = this.defaultTargetForLayer(input.layer, input.projectCwd);
    const document = this.readMarkdownFile(path)?.content ?? '';
    const block = itemBlocks(document).find(b => b.item.id === input.id);
    if (!block) return undefined;
    const item = content === undefined ? block.item : { ...block.item, content, updatedAt: this.now().toISOString() };
    this.writeMarkdownFile(path, document.slice(0, block.start) + (content === undefined ? '' : renderItem(item)) + document.slice(block.end));
    return item;
  }

  updateFormal(input: { layer: MemoryLayer; projectCwd?: string; id: string; content: string }): MemoryItem | undefined {
    if (!input.content.trim()) throw new Error('Memory content must be non-empty');
    return this.editFormal(input, input.content.trim());
  }

  deleteFormal(input: { layer: MemoryLayer; projectCwd?: string; id: string }): MemoryItem | undefined {
    return this.editFormal(input);
  }

  demoteToCandidate(input: { layer: MemoryLayer; projectCwd?: string; id: string }) {
    const path = this.defaultTargetForLayer(input.layer, input.projectCwd);
    const removed = itemBlocks(this.readMarkdownFile(path)?.content ?? '').find(b => b.item.id === input.id)?.item;
    if (!removed) throw new Error(`Formal memory item not found: ${input.id}`);
    const { candidate } = this.proposeCandidate({ content: removed.content, suggestedLayer: input.layer,
      suggestedProject: input.projectCwd, source: `从「${layerDisplayName(input.layer, input.projectCwd)}」正式记忆退回候选区` });
    this.deleteFormal(input);
    return { removed, candidate };
  }

  buildContextMemoryBlock(role: 'master' | 'worker', cwd?: string): string {
    const { persona, userProfile, proactivePolicy } = this.dual.readGlobalStaticFiles();
    const lines = [`> ${MEMORY_SOFT_PRIOR_DISCLAIMER}`];
    if (role === 'master') lines.push('### long_term/global/persona.md', persona, '### long_term/global/proactive_policy.md', proactivePolicy);
    lines.push('### long_term/global/user_profile.md', userProfile);
    if (role === 'worker' && cwd) {
      const key = projectKeyForCwd(cwd);
      const rules = this.dual.readWorkspaceLongTermRules(key);
      lines.push(`### 当前项目记忆：${normalizeProjectCwd(cwd)}`, rules || '- （暂无）');
    }
    return lines.join('\n\n').replace(/^<!-- (?:\/?memory-item|project-cwd)\b[^\n]*?-->\n?/gm, '').trim();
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
    const transcript = turns.map((item) => `[${item.role}] ${item.text}`).join('\n');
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
