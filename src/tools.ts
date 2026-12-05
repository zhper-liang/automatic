import type { MemoryManager } from './memory.ts';
import { isQuietTime, sendPhoneNotification } from './notify.ts';
import type { SessionRouter } from './router.ts';
import { normalizeProjectCwd, projectKeyForCwd, type AutopilotStore } from './store.ts';
import type {
  DshToolSpec,
  MemoryLayer,
  MemoryProposalAction,
  ModelSelectionSpec,
  NotifyConfig,
  QuietHoursConfig,
  RuntimeWriteMode,
  SnoozeAction,
  Task,
  TaskStatus,
} from './types.ts';

/**
 * Enforces DSH's strict lossless JSON contract (`isJsonValue`):
 * - Omits `undefined` object properties instead of leaking `{ k: undefined }`.
 * - Rejects `NaN`, `Infinity`, circular references, non-plain class instances, functions, symbols, and BigInts.
 */
export function toLosslessJsonValue(value: unknown, seen = new WeakSet<object>(), path = '$'): unknown {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error(`Non-finite number at ${path} is not valid DSH lossless JSON`);
    }
    return value;
  }
  if (typeof value !== 'object') {
    throw new Error(`Unsupported value type "${typeof value}" at ${path} for DSH lossless JSON`);
  }
  if (seen.has(value)) {
    throw new Error(`Circular reference at ${path} is not valid DSH lossless JSON`);
  }
  seen.add(value);
  try {
    if (Array.isArray(value)) {
      return value.map((item, idx) => toLosslessJsonValue(item, seen, `${path}[${idx}]`));
    }
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      const ctorName = (value as { constructor?: { name?: string } }).constructor?.name ?? 'Object';
      throw new Error(`Non-plain instance "${ctorName}" at ${path} is not valid DSH lossless JSON`);
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = toLosslessJsonValue(v, seen, `${path}.${k}`);
    }
    return out;
  } finally {
    seen.delete(value);
  }
}

function jsonTool(
  name: string,
  description: string,
  parameters: Record<string, unknown>,
  execute: (args: Record<string, unknown>) => Promise<unknown>,
): DshToolSpec {
  return {
    name,
    description,
    parameters,
    output: {
      schema: { type: 'object', additionalProperties: true },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    execute: async (args) => {
      const raw = await execute((args && typeof args === 'object' ? args : {}) as Record<string, unknown>);
      return toLosslessJsonValue(raw);
    },
  };
}

function asString(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Expected non-empty string for "${field}"`);
  }
  return value.trim();
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function asOptionalStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const cleaned = value.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean);
  return cleaned.length ? cleaned : [];
}

function resolveScopedRuntimePath(
  rawPath: string,
  role: 'master' | 'worker',
  workerWsKey?: string,
): { relPath: string; isBoard: boolean } {
  const clean = rawPath.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!clean || clean.includes('\0') || clean.includes('..') || !clean.endsWith('.md')) {
    throw new Error(`Invalid runtime markdown path: ${rawPath}`);
  }
  if (clean.startsWith('long_term/') || clean.startsWith('inbox/')) {
    throw new Error(
      `Refused: "${clean}" is outside System A (runtime/). long_term/ is read-only for agents; call autopilot_memory_propose to submit a reviewable proposal card instead.`,
    );
  }

  if (role === 'master') {
    const normalized =
      clean === 'dispatch_state.md'
        ? 'runtime/orchestrator/dispatch_state.md'
        : clean.startsWith('notes/')
          ? `runtime/orchestrator/${clean}`
          : clean;
    const allowed =
      normalized === 'runtime/orchestrator/dispatch_state.md' ||
      /^runtime\/orchestrator\/notes\/[^/]+\.md$/.test(normalized);
    if (!allowed) {
      throw new Error(
        `Master may only write runtime/orchestrator/dispatch_state.md or runtime/orchestrator/notes/*.md (got "${rawPath}")`,
      );
    }
    return { relPath: normalized, isBoard: false };
  }

  if (!workerWsKey) {
    throw new Error('Worker workspace key is unavailable for autopilot_runtime_write');
  }
  const wsPrefix = `runtime/workspaces/${workerWsKey}/`;
  const normalized =
    clean === 'board.md' || clean === 'scratchpad.md' || /^plans\/[^/]+\.md$/.test(clean)
      ? `${wsPrefix}${clean}`
      : clean;

  const isBoard = normalized === `${wsPrefix}board.md`;
  const isScratchpad = normalized === `${wsPrefix}scratchpad.md`;
  const isPlan = new RegExp(`^runtime/workspaces/${workerWsKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/plans/[^/]+\\.md$`).test(
    normalized,
  );
  if (!isBoard && !isScratchpad && !isPlan) {
    throw new Error(
      `Worker may only write its own workspace runtime files (${wsPrefix}{board.md, scratchpad.md, plans/*.md}); got "${rawPath}"`,
    );
  }
  return { relPath: normalized, isBoard };
}

function normalizeSuggestedTarget(rawTarget: string | undefined, workerWsKey?: string): string | undefined {
  if (!rawTarget?.trim()) return undefined;
  const clean = rawTarget.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (clean.startsWith('long_term/')) return clean;
  if (workerWsKey && (clean === 'rules.md' || clean === 'profile.md' || /^knowledge\/[^/]+\.md$/.test(clean))) {
    return `long_term/workspaces/${workerWsKey}/${clean}`;
  }
  return clean;
}

/**
 * Builds role-scoped tools (Phase 4 converged 4-tool memory/sync surface):
 * - Master: `autopilot_context_sync` + 6 task/workspace/notify tools + `autopilot_memory_find` / `autopilot_runtime_write` / `autopilot_memory_propose`
 * - Worker: `autopilot_report` + `autopilot_memory_find` / `autopilot_runtime_write` / `autopilot_memory_propose`
 * - Triage (ephemeral): read-only inspection tools (`autopilot_memory_find` etc.) + `autopilot_triage_verdict` ONLY
 * - Distill (ephemeral): `autopilot_memory_find` + `autopilot_memory_propose` ONLY (writes strictly to `inbox/pending/`)
 */
export function buildAutopilotTools(deps: {
  role: 'master' | 'worker' | 'triage' | 'distill' | 'consolidate';
  task?: Task;
  sessionId?: string;
  triageSessionId?: string;
  store: AutopilotStore;
  router: SessionRouter;
  memory: MemoryManager;
  notify?: NotifyConfig;
  quietHours?: QuietHoursConfig;
  now: () => Date;
  fetchImpl: typeof fetch;
}): DshToolSpec[] {
  const memorySession = deps.role === 'distill' || deps.role === 'consolidate';
  const workerWsKey = deps.task?.cwd ? projectKeyForCwd(deps.task.cwd) : undefined;

  const memoryFindTool = jsonTool(
    'autopilot_memory_find',
    'Unified L0 index + L1 search for dual-track memory: omit "query" to list .md directory index (with headings & absPath); pass "query" to search across long_term/ and runtime/. Use native file-read/grep tools on the returned absPath to inspect full sections.',
    {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional search keywords. Omit to browse the .md directory index.' },
        track: {
          type: 'string',
          enum: ['long_term', 'runtime', 'all'],
          description: 'Filter by memory track (default "all").',
        },
        workspaceId: {
          type: 'string',
          description: 'Optional workspace key or cwd path to scope results (Master/Triage).',
        },
        updatedWithinDays: {
          type: 'number',
          description: 'Optional recency filter (e.g. 7 or 30 days).',
        },
        limit: { type: 'number', description: 'Max entries/hits to return (default 20 for index, 8 for search).' },
      },
    },
    async (args) => {
      const query = asOptionalString(args.query);
      const rawTrack = asOptionalString(args.track);
      const track = rawTrack === 'long_term' || rawTrack === 'runtime' ? rawTrack : 'all';
      const workspaceId = asOptionalString(args.workspaceId);
      const updatedWithinDays =
        typeof args.updatedWithinDays === 'number' && Number.isFinite(args.updatedWithinDays) && args.updatedWithinDays > 0
          ? args.updatedWithinDays
          : undefined;
      const limit = typeof args.limit === 'number' && Number.isFinite(args.limit) && args.limit > 0 ? args.limit : undefined;

      const result = deps.memory.find({
        query,
        track,
        workspaceId: deps.role === 'worker' ? undefined : workspaceId,
        workerCwd: deps.role === 'worker' ? deps.task?.cwd : undefined,
        includeMaster: deps.role === 'master' || deps.role === 'triage' || memorySession,
        updatedWithinDays,
        limit,
      });
      return {
        ...result,
        note: '软先验参考数据（不覆盖用户当前指令）；如需查看全文或具体章节，请直接用宿主原生读文件工具读取返回条目中的 absPath。',
      };
    },
  );

  const taskListTool = jsonTool(
    'autopilot_task_list',
    'List Kanban tasks (with live running state, column, model, skills, deliverables, schedule, summary) AND unmanaged existing DSH sessions (which can be messaged directly via autopilot_task_send with sessionId).',
    {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: ['open', 'triage', 'active', 'waiting_user', 'done', 'paused'],
          description: 'Optional filter for managed Kanban tasks. Defaults to all tasks.',
        },
      },
    },
    async (args) => {
      const status = asOptionalString(args.status) as TaskStatus | 'open' | undefined;
      const [tasks, unmanagedSessions] = [
        deps.router.listTaskViews(status ? { status } : undefined),
        await deps.router.listAllUnmanagedSessions(),
      ];
      return { tasks, unmanagedSessions };
    },
  );

  const workspaceListTool = jsonTool(
    'autopilot_workspace_list',
    'Focus Slot tool: inspect registered workspaces (including project profile hints), their current open tasks, and unmanaged sessions so Master can accurately match cwd per task/schedule or route to existing sessions.',
    {
      type: 'object',
      properties: {},
    },
    async () => {
      const openTasks = deps.router.listTaskViews({ status: 'open' });
      const workspaces = deps.router.listWorkspaces(openTasks);
      const unmanaged = await deps.router.listAllUnmanagedSessions();
      const tasksByCwd = new Map<string, Array<{ id: string; title: string; column: string; summary: string }>>();
      for (const t of openTasks) {
        const norm = normalizeProjectCwd(t.cwd);
        const list = tasksByCwd.get(norm) ?? [];
        list.push({ id: t.id, title: t.title, column: t.column, summary: t.summary });
        tasksByCwd.set(norm, list);
      }
      const sessionsByCwd = new Map<string, typeof unmanaged>();
      const unmatchedSessions: typeof unmanaged = [];
      const knownNorms = new Set(workspaces.map((ws) => normalizeProjectCwd(ws.path)));
      for (const s of unmanaged) {
        if (s.cwd) {
          const norm = normalizeProjectCwd(s.cwd);
          if (knownNorms.has(norm)) {
            const list = sessionsByCwd.get(norm) ?? [];
            list.push(s);
            sessionsByCwd.set(norm, list);
            continue;
          }
        }
        unmatchedSessions.push(s);
      }
      return {
        workspaces: workspaces.map((ws) => {
          const norm = normalizeProjectCwd(ws.path);
          const wsSessions = sessionsByCwd.get(norm) ?? [];
          return {
            id: ws.id,
            path: ws.path,
            ...(ws.title ? { title: ws.title } : {}),
            ...(ws.profileHint ? { profileHint: ws.profileHint } : {}),
            ...(ws.boardSummary ? { boardSummary: ws.boardSummary } : {}),
            tasks: tasksByCwd.get(norm) ?? [],
            ...(wsSessions.length ? { unmanagedSessions: wsSessions } : {}),
          };
        }),
        ...(unmatchedSessions.length ? { unmanagedSessions: unmatchedSessions } : {}),
      };
    },
  );

  const taskReadTool = jsonTool(
    'autopilot_task_read',
    'Read the most recent clean user/assistant turns from a managed task (by taskId) or any existing unmanaged DSH session (by sessionId).',
    {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'Managed task ID (optional if sessionId is provided).' },
        sessionId: { type: 'string', description: 'Target DSH session ID (works for both managed and unmanaged sessions).' },
        limit: { type: 'number', description: 'Number of recent turns (default 6).' },
      },
    },
    async (args) => {
      const limit = typeof args.limit === 'number' && args.limit > 0 ? Math.min(20, args.limit) : 6;
      const taskId = asOptionalString(args.taskId);
      const sessionId = asOptionalString(args.sessionId);
      if (taskId && deps.store.getTask(taskId)) {
        return deps.router.readTaskTail(taskId, limit);
      }
      const targetSessionId = sessionId ?? taskId;
      if (!targetSessionId) throw new Error('Expected non-empty "taskId" or "sessionId"');
      return deps.router.readSessionTail(targetSessionId, limit);
    },
  );

  if (deps.role === 'triage') {
    const sessionId = deps.triageSessionId;
    const verdictTool = jsonTool(
      'autopilot_triage_verdict',
      'Submit the final triage verdict for this background event batch: NO_ACTION discards cleanly without polluting Master history; ESCALATE forwards one concise summary to Master.',
      {
        type: 'object',
        properties: {
          verdict: {
            type: 'string',
            enum: ['NO_ACTION', 'ESCALATE'],
            description: 'Use NO_ACTION unless Master genuinely needs to act or notify the user.',
          },
          summary: {
            type: 'string',
            description: 'Required when ESCALATE: 1-3 concise sentences summarizing what requires Master attention.',
          },
          suggestedAction: {
            type: 'string',
            description: 'Optional concise recommendation for Master.',
          },
          urgent: {
            type: 'boolean',
            description: 'Set true only for genuinely urgent blockers or deadlines.',
          },
        },
        required: ['verdict'],
      },
      async (args) => {
        if (!sessionId) throw new Error('Triage session ID is missing');
        const rawVerdict = asString(args.verdict, 'verdict').toUpperCase();
        const verdict = rawVerdict === 'ESCALATE' ? 'ESCALATE' : 'NO_ACTION';
        const recorded = deps.router.recordTriageVerdict(sessionId, {
          verdict,
          summary: asOptionalString(args.summary),
          suggestedAction: asOptionalString(args.suggestedAction),
          urgent: args.urgent === true,
        });
        return { recorded: true, verdict: recorded.verdict };
      },
    );
    return [verdictTool, taskListTool, workspaceListTool, taskReadTool, memoryFindTool];
  }

  const runtimeWriteTool = jsonTool(
    'autopilot_runtime_write',
    'Controlled write to System A (runtime/ ONLY): Master writes dispatch_state.md or notes/*.md; Worker writes its own board.md (YAML header auto-projected from tasks.json), scratchpad.md, or plans/*.md. Rejects long_term/.',
    {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description:
            'Target runtime .md path (Master: "dispatch_state.md" or "runtime/orchestrator/dispatch_state.md"; Worker: "board.md", "scratchpad.md", "plans/<task>.md", or full runtime/workspaces/<ws>/...).',
        },
        content: { type: 'string', description: 'Markdown content to write (for board.md, write narrative sections only).' },
        mode: {
          type: 'string',
          enum: ['overwrite', 'append', 'replace_section'],
          description: 'Write mode (default "overwrite"). Use "overwrite" for dispatch_state.md and board.md snapshots.',
        },
        section: {
          type: 'string',
          description: 'Optional Markdown heading (e.g. "## 下一步") when mode is "append" or "replace_section".',
        },
      },
      required: ['path', 'content'],
    },
    async (args) => {
      const rawPath = asString(args.path, 'path');
      const content = asString(args.content, 'content');
      const rawMode = asOptionalString(args.mode);
      const mode: RuntimeWriteMode =
        rawMode === 'append' || rawMode === 'replace_section' ? rawMode : 'overwrite';
      const section = asOptionalString(args.section);

      const resolved = resolveScopedRuntimePath(rawPath, deps.role as 'master' | 'worker', workerWsKey);
      if (resolved.isBoard && deps.task?.cwd) {
        let nextNarrative = content;
        if (mode !== 'overwrite') {
          const existing = deps.memory.readMarkdownFile(resolved.relPath)?.content ?? '';
          const stripped = existing.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
          if (mode === 'replace_section' && section) {
            const escaped = section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(`(^|\\r?\\n)(${escaped}\\r?\\n)([\\s\\S]*?)(?=\\r?\\n#{1,6}\\s+|$)`);
            nextNarrative = regex.test(stripped)
              ? stripped.replace(regex, `$1$2\n${content.trim()}\n`)
              : `${stripped.trimEnd()}\n\n${section}\n\n${content.trim()}\n`;
          } else if (section) {
            const escaped = section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(`(^|\\r?\\n)(${escaped}\\r?\\n)([\\s\\S]*?)(?=\\r?\\n#{1,6}\\s+|$)`);
            nextNarrative = regex.test(stripped)
              ? stripped.replace(regex, (_m, lead, head, body) => `${lead}${head}${String(body).trimEnd()}\n${content.trim()}\n`)
              : `${stripped.trimEnd()}\n\n${section}\n\n${content.trim()}\n`;
          } else {
            nextNarrative = `${stripped.trimEnd()}\n\n${content.trim()}\n`;
          }
        }
        const relPath = deps.router.writeWorkspaceBoardNarrative(deps.task.cwd, nextNarrative);
        const saved = deps.memory.readMarkdownFile(relPath);
        deps.router.notifyExternalChange('runtime-write');
        return {
          written: true,
          relPath,
          ...(saved ? { absPath: saved.absPath, updatedAt: saved.updatedAt } : {}),
          boardHeaderProjected: true,
        };
      }

      const saved = deps.memory.writeRuntimeMarkdown(resolved.relPath, content, { mode, section });
      deps.router.notifyExternalChange('runtime-write');
      return { written: true, ...saved };
    },
  );

  const memoryProposeTool = jsonTool(
    'autopilot_memory_propose',
    'Propose a durable fact, rule, profile, or knowledge update into inbox/pending/ for explicit user approval into long_term/ (never mutates long_term/ directly).',
    {
      type: 'object',
      properties: {
        content: { type: 'string', description: 'Concise durable fact, preference, rule, or project profile to propose.' },
        suggestedTarget: {
          type: 'string',
          description:
            'Target long_term/ .md path (e.g. "long_term/global/user_profile.md", "long_term/workspaces/<ws>/rules.md", or Worker shortcuts "rules.md" / "profile.md" / "knowledge/<topic>.md").',
        },
        suggestedSection: {
          type: 'string',
          description: 'Optional Markdown heading inside target file (e.g. "## 缓存策略").',
        },
        action: {
          type: 'string',
          enum: ['append', 'replace_section', 'new_file'],
          description: 'Proposed edit action (default "append"; prefer "replace_section" when updating an existing rule).',
        },
        evidence: {
          type: 'string',
          description: 'Short factual quote/provenance proving why this deserves long-term retention.',
        },
        suggestedLayer: {
          type: 'string',
          enum: ['master', 'all-projects', 'project'],
          description: 'Optional fallback layer hint when suggestedTarget is omitted.',
        },
        projectCwd: { type: 'string', description: 'Optional workspace directory when suggestedLayer is "project".' },
        reason: { type: 'string', description: 'Optional short provenance/source label.' },
      },
      required: ['content'],
    },
    async (args) => {
      const content = asString(args.content, 'content');
      const rawLayer = asOptionalString(args.suggestedLayer);
      const suggestedLayer: MemoryLayer =
        rawLayer === 'master' || rawLayer === 'all-projects' || rawLayer === 'project'
          ? rawLayer
          : deps.task?.cwd
            ? 'project'
            : deps.role === 'master'
              ? 'master'
              : 'all-projects';
      const suggestedProject = asOptionalString(args.projectCwd) ?? deps.task?.cwd;
      const suggestedTarget = normalizeSuggestedTarget(asOptionalString(args.suggestedTarget), workerWsKey);
      const suggestedSection = asOptionalString(args.suggestedSection);
      const rawAction = asOptionalString(args.action);
      const action: MemoryProposalAction | undefined =
        rawAction === 'append' || rawAction === 'replace_section' || rawAction === 'new_file' ? rawAction : undefined;
      if (deps.role === 'consolidate') {
        if (action !== 'replace_section' || !suggestedTarget || !suggestedSection) {
          throw new Error('Memory consolidation requires a replace_section proposal with a target and section');
        }
        const file = deps.memory.readMarkdownFile(suggestedTarget);
        if (!file?.content.split(/\r?\n/).some(line => /^#{1,6}\s+/.test(line) && line === suggestedSection)) {
          throw new Error('Consolidation target heading not found');
        }
      }
      const evidence = asOptionalString(args.evidence);
      const reason = asOptionalString(args.reason);
      const source =
        reason ??
        (memorySession
          ? '来自旁路模型自动提炼'
          : deps.task
            ? `来自子任务「${deps.task.title}」提议`
            : '来自总管助理提议');

      const result = deps.memory.proposeFromAgent({
        sessionId: deps.sessionId ?? deps.task?.sessionId,
        role: deps.role as 'master' | 'worker' | 'distill' | 'consolidate',
        content,
        source,
        suggestedLayer,
        suggestedProject,
        suggestedTarget,
        suggestedSection,
        action,
        evidence,
      });
      if (result.queuedInCandidates && !result.deduplicated) {
        deps.router.notifyExternalChange('memory-candidate');
      }
      return result;
    },
  );

  if (memorySession) {
    return [memoryFindTool, memoryProposeTool];
  }

  const memoryTools: DshToolSpec[] = [memoryFindTool, runtimeWriteTool, memoryProposeTool];

  if (deps.role === 'worker') {
    const workerTools: DshToolSpec[] = [];
    if (deps.task) {
      const taskId = deps.task.id;
      workerTools.push(
        jsonTool(
          'autopilot_report',
          'Report structured task progress, completion, deliverables, or user decision options directly to the shared Kanban card.',
          {
            type: 'object',
            properties: {
              status: {
                type: 'string',
                enum: ['done', 'blocked', 'need_input', 'progress'],
                description: '"done" / "blocked" / "need_input" move card to Needs You; "progress" updates summary while still running.',
              },
              summary: { type: 'string', description: 'Concise 1-3 sentence outcome or status summary for the card.' },
              ask: { type: 'string', description: 'Optional short question if user decision is needed.' },
              options: {
                type: 'array',
                items: { type: 'string' },
                description: 'Optional 2-4 clickable decision labels rendered directly as buttons on the Kanban card.',
              },
              deliverables: {
                type: 'array',
                items: { type: 'string' },
                description: 'Optional relative file paths produced or modified.',
              },
            },
            required: ['status', 'summary'],
          },
          async (args) => {
            const rawStatus = asString(args.status, 'status');
            const status =
              rawStatus === 'done' || rawStatus === 'blocked' || rawStatus === 'need_input' || rawStatus === 'progress'
                ? rawStatus
                : 'need_input';
            const updated = deps.router.recordWorkerReport(taskId, {
              status,
              summary: asString(args.summary, 'summary'),
              ask: asOptionalString(args.ask),
              options: asOptionalStringArray(args.options),
              deliverables: asOptionalStringArray(args.deliverables),
            });
            return { recorded: true, task: updated };
          },
        ),
      );
    }
    return [...workerTools, ...memoryTools];
  }

  const masterTools: DshToolSpec[] = [
    jsonTool(
      'autopilot_context_sync',
      'KV-safe runtime dashboard sync for Master: returns Full Snapshot (initial / after compaction / turn or time threshold / forceFull) or compact Hash Delta / unchanged status at message tail without mutating frozen systemPrompt.',
      {
        type: 'object',
        properties: {
          sinceHash: {
            type: 'string',
            description: 'Optional combinedHash from the previous sync to check for incremental delta.',
          },
          forceFull: {
            type: 'boolean',
            description: 'Set true to force a Full Snapshot (e.g. right after context compaction).',
          },
        },
      },
      async (args) => {
        const res = deps.router.syncMasterContext({
          sinceHash: asOptionalString(args.sinceHash),
          forceFull: args.forceFull === true,
          countAsUserTurn: false,
        });
        return {
          mode: res.mode,
          reason: res.reason,
          unchanged: res.unchanged,
          combinedHash: res.combinedHash,
          nowIso: res.nowIso,
          freezeEpoch: res.freezeEpoch,
          userTurnsSinceFullSnapshot: res.userTurnsSinceFullSnapshot,
          ...(res.text ? { context: res.text } : {}),
        };
      },
    ),
    taskListTool,
    workspaceListTool,
    jsonTool(
      'autopilot_task_create',
      'Create a tracked task with its own isolated DSH session, honoring explicit or verbal model/cwd/skills/priority overrides. When creating multiple tasks or schedules in one conversation, select the best matching cwd independently for EACH item based on its own domain/workspace profile — NEVER reuse the previous item cwd by inertia.',
      {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short human-readable task/session title.' },
          prompt: { type: 'string', description: 'Self-contained initial instruction for the isolated worker session (worker cannot see Master chat history).' },
          description: { type: 'string', description: 'Optional detailed Markdown background/acceptance notes.' },
          cwd: { type: 'string', description: 'Exact working directory path from the registered workspace list, chosen independently for THIS specific task/schedule (never blindly copy a previous task cwd).' },
          deadline: { type: 'string', description: 'Optional ISO-8601 deadline.' },
          nextNudgeAt: { type: 'string', description: 'Optional ISO-8601 one-shot follow-up or snooze time.' },
          snoozeAction: {
            type: 'string',
            enum: ['notify', 'wake_worker'],
            description: 'When startMode is "later", whether due time surfaces to Kanban ("notify") or auto-wakes the worker ("wake_worker").',
          },
          priority: { type: 'number', description: 'Optional numeric priority (0=normal, 1=high, 2=urgent).' },
          model: {
            type: 'string',
            description: 'Optional model override (e.g. "deepseek-official/deepseek-reasoner" or "deepseek-reasoner").',
          },
          reasoningEffort: { type: 'string', description: 'Optional reasoning effort when model is specified.' },
          skills: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional skill names to emphasize for this task.',
          },
          startMode: {
            type: 'string',
            enum: ['running', 'later', 'triage'],
            description: 'Default "running" dispatches immediately; "later" puts into Scheduled/Paused; "triage" puts rough ideas into Triage without starting a worker yet.',
          },
          schedule: {
            type: 'object',
            description:
              'Optional native dsh-schedule binding (preferred over raw schedule_create for reminders, timed tasks, and recurring automations).',
            properties: {
              mode: { type: 'string', enum: ['once', 'recurring'] },
              summary: { type: 'string', description: 'Short human-readable schedule summary.' },
              paused: { type: 'boolean' },
              timing: {
                type: 'object',
                description:
                  'DSH native ScheduleTiming: { kind: "at", at: ISO | { date, time, time_zone } } | { kind: "after", after_seconds } | { kind: "every", every_seconds } | { kind: "daily", daily: { time, time_zone } } | { kind: "weekly", weekly: { time, time_zone, weekdays } } | { kind: "cron", cron: { expression, time_zone } } | { kind: "rrule", rrule }.',
                additionalProperties: true,
              },
            },
          },
        },
        required: ['title', 'prompt'],
      },
      async (args) => {
        let modelSpec: ModelSelectionSpec | undefined;
        const rawModel = asOptionalString(args.model);
        if (rawModel) {
          modelSpec = await deps.router.resolveModelSpec(rawModel);
          const effort = asOptionalString(args.reasoningEffort);
          if (modelSpec && effort) modelSpec = { ...modelSpec, reasoningEffort: effort };
        }
        const rawSchedule =
          args.schedule && typeof args.schedule === 'object' && !Array.isArray(args.schedule)
            ? (args.schedule as {
                mode?: string;
                summary?: string;
                paused?: boolean;
                timing?: Record<string, unknown>;
              })
            : undefined;
        const scheduleBinding = rawSchedule
          ? {
              mode: (rawSchedule.mode === 'once' ? 'once' : 'recurring') as 'once' | 'recurring',
              ...(typeof rawSchedule.summary === 'string' && rawSchedule.summary.trim()
                ? { summary: rawSchedule.summary.trim() }
                : {}),
              ...(rawSchedule.paused === true ? { paused: true } : {}),
            }
          : undefined;
        const startMode =
          args.startMode === 'triage'
            ? 'triage'
            : args.startMode === 'later'
              ? 'later'
              : scheduleBinding && args.startMode !== 'running'
                ? 'later'
                : 'running';
        const snoozeAction: SnoozeAction | undefined =
          args.snoozeAction === 'wake_worker' ? 'wake_worker' : args.snoozeAction === 'notify' ? 'notify' : undefined;
        const task = await deps.router.createScheduledTask({
          title: asString(args.title, 'title'),
          prompt: asString(args.prompt, 'prompt'),
          description: asOptionalString(args.description),
          cwd: asOptionalString(args.cwd),
          deadline: asOptionalString(args.deadline),
          nextNudgeAt: asOptionalString(args.nextNudgeAt),
          snoozeAction,
          schedule: scheduleBinding,
          scheduleTiming: rawSchedule?.timing,
          priority: typeof args.priority === 'number' && Number.isFinite(args.priority) ? args.priority : undefined,
          model: modelSpec,
          skills: asOptionalStringArray(args.skills),
          startMode,
        });
        return { task };
      },
    ),
    jsonTool(
      'autopilot_task_send',
      'Route a follow-up message or instruction to an existing managed Kanban task (via taskId) OR directly to any existing unmanaged DSH session (via sessionId) without forcing takeover.',
      {
        type: 'object',
        properties: {
          taskId: { type: 'string', description: 'Target managed task ID (optional if sessionId is provided).' },
          sessionId: { type: 'string', description: 'Target existing DSH session ID (supports sending directly into unmanaged sessions without taking them over).' },
          text: { type: 'string', description: 'Instruction or update to send.' },
          mode: { type: 'string', enum: ['queue', 'steer'], description: 'Delivery mode (default "queue").' },
        },
        required: ['text'],
      },
      async (args) => {
        const taskId = asOptionalString(args.taskId);
        const sessionId = asOptionalString(args.sessionId);
        const text = asString(args.text, 'text');
        const mode = args.mode === 'steer' ? 'steer' : 'queue';

        if (taskId && deps.store.getTask(taskId)) {
          const task = await deps.router.sendToTask(taskId, text, mode);
          return { task, sent: true, managed: true, sessionId: task.sessionId, mode };
        }
        const targetSessionId = sessionId ?? taskId;
        if (!targetSessionId) throw new Error('Expected non-empty "taskId" or "sessionId"');
        return deps.router.sendToExistingSession(targetSessionId, text, mode);
      },
    ),
    jsonTool(
      'autopilot_task_update',
      'Update task status, description, priority, model, skills, deadline, follow-up alarm, snoozeAction, or summary directly (0 worker tokens).',
      {
        type: 'object',
        properties: {
          taskId: { type: 'string' },
          status: { type: 'string', enum: ['triage', 'active', 'waiting_user', 'done', 'paused'] },
          description: { type: 'string' },
          priority: { type: 'number' },
          model: { type: 'string' },
          reasoningEffort: { type: 'string' },
          skills: { type: 'array', items: { type: 'string' } },
          deadline: { type: 'string' },
          nextNudgeAt: { type: 'string' },
          snoozeAction: { type: 'string', enum: ['notify', 'wake_worker'] },
          summary: { type: 'string' },
        },
        required: ['taskId'],
      },
      async (args) => {
        const taskId = asString(args.taskId, 'taskId');
        const patch: Record<string, unknown> = {};
        if (typeof args.status === 'string') patch.status = args.status;
        if (typeof args.description === 'string') patch.description = args.description.trim();
        if (typeof args.priority === 'number' && Number.isFinite(args.priority)) patch.priority = args.priority;
        if (typeof args.deadline === 'string') patch.deadline = args.deadline;
        if (typeof args.nextNudgeAt === 'string') patch.nextNudgeAt = args.nextNudgeAt;
        if (args.snoozeAction === 'notify' || args.snoozeAction === 'wake_worker') {
          patch.snoozeAction = args.snoozeAction;
        }
        if (typeof args.summary === 'string') patch.summary = args.summary;
        const skills = asOptionalStringArray(args.skills);
        if (skills !== undefined) patch.skills = skills;
        const rawModel = asOptionalString(args.model);
        if (rawModel) {
          const spec = await deps.router.resolveModelSpec(rawModel);
          const effort = asOptionalString(args.reasoningEffort);
          if (spec) patch.model = effort ? { ...spec, reasoningEffort: effort } : spec;
        }
        const updated = await deps.router.updateTaskFields(taskId, patch);
        return { task: updated };
      },
    ),
    taskReadTool,
    jsonTool(
      'autopilot_notify_user',
      'Outbox primitive (optional mobile webhook): only active when mobile notify is configured.',
      {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short notification title.' },
          body: { type: 'string', description: 'Concise actionable body (1-2 sentences).' },
          sessionId: { type: 'string', description: 'Optional session ID to deep-link (defaults to Master).' },
          urgent: { type: 'boolean', description: 'Set true only to bypass quietHours for truly urgent alerts.' },
        },
        required: ['title', 'body'],
      },
      async (args) => {
        const title = asString(args.title, 'title');
        const body = asString(args.body, 'body');
        const sessionId = asOptionalString(args.sessionId) ?? deps.router.masterSessionId;
        const urgent = args.urgent === true;

        if (!urgent && isQuietTime(deps.now(), deps.quietHours)) {
          return { sent: false, reason: 'quiet-hours' };
        }
        return sendPhoneNotification(deps.notify, { title, body, sessionId }, deps.fetchImpl);
      },
    ),
  ];

  return [...masterTools, ...memoryTools];
}
