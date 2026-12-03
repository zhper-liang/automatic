import type { IncomingMessage, ServerResponse } from 'node:http';
import type { HeartbeatEngine } from './heartbeat.ts';
import type { EventInbox } from './inbox.ts';
import type { MemoryManager } from './memory.ts';
import { extractTurns, type SessionRouter } from './router.ts';
import { listBundledSkills } from './skills.ts';
import { isOpenTask, normalizeProjectCwd, stripUndefined, type AutopilotStore } from './store.ts';
import { isDistillSessionId, isTriageSessionId } from './triage.ts';
import type {
  AutopilotSettings,
  DshContext,
  DshPromptMode,
  DshScheduleService,
  MemoryLayer,
  MemoryProposalAction,
  ModelSelectionSpec,
  SnoozeAction,
  TaskScheduleBinding,
} from './types.ts';

const API_PREFIX = '/api/autopilot';
const MAX_BODY_BYTES = 1024 * 1024;
const LOOPBACK_HOSTS = new Set(['127.0.0.1', '[::1]', '::1', 'localhost']);

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface ConnectionLike {
  admit?: (req: IncomingMessage) => { rejection?: number } | undefined;
  requestRejection?: (req: IncomingMessage) => number | undefined;
}

export interface BridgeOptions {
  ctx: DshContext;
  store: AutopilotStore;
  inbox: EventInbox;
  memory: MemoryManager;
  router: SessionRouter;
  heartbeat?: HeartbeatEngine;
  now: () => Date;
  getConnection?: () => ConnectionLike | undefined;
  getScheduleService?: () => DshScheduleService | undefined;
}

function parseAuthority(raw: string | undefined, defaultScheme = 'http'): {
  scheme: string;
  hostname: string;
  port: string;
} | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const url = new URL(raw.includes('://') ? raw.trim() : `${defaultScheme}://${raw.trim()}`);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    const port = url.port || (url.protocol === 'https:' ? '443' : '80');
    return { scheme: url.protocol.replace(':', ''), hostname: url.hostname.toLowerCase(), port };
  } catch {
    return null;
  }
}

function isDesktopRelayReferer(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'dsh-app:' &&
      url.hostname === 'app' &&
      url.port === '' &&
      url.username === '' &&
      url.password === ''
    );
  } catch {
    return false;
  }
}

/**
 * Enforces DSH's request trust fence before any `/api/autopilot/*` route runs
 * (since `/api/autopilot` outranks `/api` in `webServer` longest-prefix dispatch).
 */
export function checkRequestTrust(
  req: IncomingMessage,
  getConnection?: () => ConnectionLike | undefined,
): number | undefined {
  let connection: ConnectionLike | undefined;
  try {
    connection = getConnection?.();
    if (connection && typeof connection.admit === 'function') {
      const admission = connection.admit(req);
      const status = admission && typeof admission === 'object' ? admission.rejection : undefined;
      return status;
    }
    if (connection && typeof connection.requestRejection === 'function') {
      return connection.requestRejection(req);
    }
  } catch {
    return 503;
  }

  const host = parseAuthority(typeof req.headers.host === 'string' ? req.headers.host : undefined, 'http');
  if (!host || !LOOPBACK_HOSTS.has(host.hostname)) return 403;

  const site = String(req.headers['sec-fetch-site'] ?? '').toLowerCase();
  if (site === 'cross-site') return 403;

  for (const header of ['origin', 'referer'] as const) {
    const raw = req.headers[header];
    if (typeof raw !== 'string' || !raw.trim()) continue;
    if (header === 'referer' && isDesktopRelayReferer(raw)) {
      if (req.headers.origin !== undefined || req.headers['sec-fetch-site'] !== undefined) return 403;
      continue;
    }
    const authority = parseAuthority(raw);
    if (!authority) return 403;
    if (authority.scheme !== host.scheme || authority.hostname !== host.hostname || authority.port !== host.port) {
      return 403;
    }
  }
  return undefined;
}

function getOptionalService<K extends keyof DshContext>(ctx: DshContext, name: K): DshContext[K] | undefined {
  const fromGet = ctx.get?.(name as string) as DshContext[K] | undefined;
  if (fromGet !== undefined) return fromGet;
  try {
    return ctx[name];
  } catch {
    // Cordis 4 throws when accessing un-injected service properties directly on ctx.
    return undefined;
  }
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) throw new HttpError(413, 'payload-too-large');
    chunks.push(buf);
  }
  if (!chunks.length) return {};
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'invalid-json');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new HttpError(400, 'expected-json-object');
  }
  return parsed as Record<string, unknown>;
}

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  const payload = JSON.stringify(stripUndefined(data));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function asNonEmpty(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new HttpError(400, `missing-or-invalid-${field}`);
  }
  return value.trim();
}

function parseLayer(value: unknown): MemoryLayer {
  if (value === 'master' || value === 'all-projects' || value === 'project') return value;
  throw new HttpError(400, 'invalid-memory-layer');
}

/**
 * Same-origin HTTP + SSE bridge mounted onto DSH `ctx.webServer` at `/api/autopilot`.
 */
export class AutopilotBridge {
  private readonly options: BridgeOptions;
  private readonly sseClients = new Set<ServerResponse>();
  private readonly keepaliveTimer: ReturnType<typeof setInterval>;
  private readonly unsubscribeRouter: () => void;

  constructor(options: BridgeOptions) {
    this.options = options;
    this.unsubscribeRouter = options.router.subscribe((event) => {
      this.broadcast('change', event);
    });
    this.keepaliveTimer = setInterval(() => {
      for (const client of this.sseClients) {
        try {
          client.write(': keepalive\n\n');
        } catch {
          this.sseClients.delete(client);
        }
      }
    }, 25_000);
    this.keepaliveTimer.unref?.();
  }

  dispose(): void {
    this.unsubscribeRouter();
    clearInterval(this.keepaliveTimer);
    for (const client of this.sseClients) {
      try {
        client.end();
      } catch {
        // Ignore already-closed client streams.
      }
    }
    this.sseClients.clear();
  }

  broadcast(eventName: string, payload: unknown): void {
    const frame = `event: ${eventName}\ndata: ${JSON.stringify(stripUndefined(payload))}\n\n`;
    for (const client of this.sseClients) {
      try {
        client.write(frame);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  async handleHttp(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const rejected = checkRequestTrust(req, this.options.getConnection);
    if (rejected !== undefined) {
      sendJson(res, rejected, { error: 'forbidden-or-unauthorized', status: rejected });
      return;
    }

    const url = new URL(req.url ?? API_PREFIX, 'http://127.0.0.1');
    const rawPath = url.pathname.replace(/\/+$/, '') || '/';
    if (rawPath !== API_PREFIX && !rawPath.startsWith(`${API_PREFIX}/`)) {
      sendJson(res, 404, { error: 'not-found' });
      return;
    }
    const subPath = rawPath === API_PREFIX ? '/' : rawPath.slice(API_PREFIX.length);
    const method = (req.method ?? 'GET').toUpperCase();

    try {
      await this.dispatch(method, subPath, url, req, res);
    } catch (error) {
      if (error instanceof HttpError) {
        sendJson(res, error.status, { error: error.message });
        return;
      }
      const message = error instanceof Error ? error.message : String(error);
      const status = /not found/i.test(message) ? 404 : /required|invalid|non-empty/i.test(message) ? 400 : 500;
      sendJson(res, status, { error: message });
    }
  }

  private async dispatch(
    method: string,
    subPath: string,
    url: URL,
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    const { store, router, memory, inbox } = this.options;

    if (method === 'GET' && subPath === '/events') {
      this.handleSse(req, res);
      return;
    }

    if (method === 'GET' && subPath === '/snapshot') {
      const tasks = router.listTaskViews();
      sendJson(res, 200, {
        masterSessionId: router.masterSessionId,
        masterCwd: router.masterCwd,
        defaultCwd: router.defaultCwd,
        workspaces: router.listWorkspaces(tasks.filter(isOpenTask)),
        tasks,
        settings: store.readSettings(),
        telemetry: router.getMasterTelemetry().summary,
        memory: {
          candidates: memory.listCandidates(),
          formal: memory.listFormal(),
          pendingProposalsCount: memory.dual.countPendingProposals(),
        },
      });
      return;
    }

    if (method === 'GET' && subPath === '/telemetry') {
      sendJson(res, 200, router.getMasterTelemetry());
      return;
    }

    if (method === 'POST' && subPath === '/heartbeat/nudge') {
      if (!this.options.heartbeat) {
        sendJson(res, 501, { error: 'heartbeat-unavailable' });
        return;
      }
      const result = await this.options.heartbeat.nudge();
      sendJson(res, 200, { result });
      return;
    }

    if (method === 'GET' && subPath === '/catalog') {
      await this.handleCatalog(url, res);
      return;
    }

    if (method === 'PATCH' && subPath === '/settings') {
      const body = await readJsonBody(req);
      for (const field of ['triageModel', 'memoryModel'] as const) {
        if (typeof body[field] === 'string') {
          const spec = await router.resolveModelSpec(body[field] as string);
          if (spec) body[field] = spec;
          else delete body[field];
        }
      }
      const prev = store.readSettings();
      const next = store.updateSettings(body as Partial<AutopilotSettings>);
      if (next.masterModel && JSON.stringify(prev.masterModel) !== JSON.stringify(next.masterModel)) {
        await router.applyMasterModel(next.masterModel);
      }
      router.notifyExternalChange('settings');
      sendJson(res, 200, { settings: next });
      return;
    }

    if (method === 'POST' && subPath === '/master/message') {
      const body = await readJsonBody(req);
      const text = asNonEmpty(body.text, 'text');
      const mode: DshPromptMode = body.mode === 'queue' ? 'queue' : 'steer';
      await router.sendToMaster(text, mode);
      sendJson(res, 200, { sent: true });
      return;
    }

    if (subPath === '/tasks' || subPath.startsWith('/tasks/')) {
      await this.handleTaskRoute(method, subPath, url, req, res);
      return;
    }

    if (subPath === '/memory' || subPath.startsWith('/memory/')) {
      await this.handleMemoryRoute(method, subPath, url, req, res);
      return;
    }

    if (subPath === '/schedules' || subPath.startsWith('/schedules/')) {
      await this.handleScheduleRoute(method, subPath, url, req, res);
      return;
    }

    if (method === 'POST' && subPath === '/inbox') {
      const body = await readJsonBody(req);
      const title = asNonEmpty(body.title, 'title');
      const content = typeof body.body === 'string' ? body.body : '';
      const dedupeKey =
        typeof body.dedupeKey === 'string' && body.dedupeKey.trim()
          ? body.dedupeKey.trim()
          : `ext:${title}:${this.options.now().getTime()}`;
      const result = inbox.enqueue({
        dedupeKey,
        kind: 'external',
        title,
        body: content,
        taskId: typeof body.taskId === 'string' ? body.taskId : undefined,
        sessionId: typeof body.sessionId === 'string' ? body.sessionId : undefined,
      });
      const drained = body.drain === false ? 0 : await router.drainInbox();
      router.notifyExternalChange('inbox-enqueue');
      sendJson(res, 201, { ...result, drained });
      return;
    }

    sendJson(res, 404, { error: 'route-not-found' });
  }

  private handleSse(req: IncomingMessage, res: ServerResponse): void {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders?.();
    this.sseClients.add(res);
    res.write(`event: ready\ndata: ${JSON.stringify({ at: this.options.now().toISOString() })}\n\n`);
    const cleanup = () => {
      this.sseClients.delete(res);
    };
    req.on('close', cleanup);
    res.on('close', cleanup);
  }

  private async handleCatalog(url: URL, res: ServerResponse): Promise<void> {
    const { ctx, router } = this.options;
    const cwd = url.searchParams.get('cwd')?.trim() || router.defaultCwd;

    let models: unknown = null;
    if (ctx.sessionController.modelCatalog) {
      try {
        models = await ctx.sessionController.modelCatalog();
      } catch {
        models = null;
      }
    }

    const masterNorm = normalizeProjectCwd(router.masterCwd);
    const workspaces = ctx.workspaceRegistry.list
      ? ctx.workspaceRegistry
          .list()
          .filter((w) => !w.path || normalizeProjectCwd(w.path) !== masterNorm)
          .map((w) => ({ id: w.id, path: w.path, title: w.title }))
      : [];

    let externalSkills: Array<{ name: string; description: string; source?: string }> = [];
    const skillSvc = getOptionalService(ctx, 'skills');
    if (skillSvc?.list) {
      try {
        externalSkills = await skillSvc.list({ cwd });
      } catch {
        externalSkills = [];
      }
    }
    const bundledSkills = listBundledSkills().map((s) => ({
      name: s.name,
      description: s.description,
      source: s.source,
    }));
    const seenSkills = new Set(bundledSkills.map((s) => s.name));
    const skills = [...bundledSkills, ...externalSkills.filter((s) => !seenSkills.has(s.name))];

    sendJson(res, 200, { models, workspaces, skills });
  }

  private async handleTaskRoute(
    method: string,
    subPath: string,
    url: URL,
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    const { router } = this.options;
    if (method === 'GET' && subPath === '/tasks') {
      const statusParam = url.searchParams.get('status') ?? undefined;
      sendJson(res, 200, {
        tasks: router.listTaskViews(statusParam ? { status: statusParam as 'open' } : undefined),
      });
      return;
    }

    if (method === 'POST' && subPath === '/tasks') {
      const body = await readJsonBody(req);
      const title = asNonEmpty(body.title, 'title');
      const prompt = typeof body.prompt === 'string' && body.prompt.trim() ? body.prompt.trim() : title;
      const description = typeof body.description === 'string' && body.description.trim() ? body.description.trim() : undefined;
      let model: ModelSelectionSpec | undefined;
      if (typeof body.model === 'string' || (body.model && typeof body.model === 'object')) {
        model = await router.resolveModelSpec(body.model as string | ModelSelectionSpec);
        if (model && typeof body.reasoningEffort === 'string' && body.reasoningEffort.trim()) {
          model = { ...model, reasoningEffort: body.reasoningEffort.trim() };
        }
      }

      const rawSchedule =
        body.schedule && typeof body.schedule === 'object' && !Array.isArray(body.schedule)
          ? (body.schedule as {
              mode?: string;
              summary?: string;
              nextRunAt?: string;
              paused?: boolean;
              timing?: Record<string, unknown>;
            })
          : undefined;
      const scheduleBinding: TaskScheduleBinding | undefined = rawSchedule
        ? {
            mode: rawSchedule.mode === 'recurring' ? 'recurring' : 'once',
            ...(typeof rawSchedule.summary === 'string' && rawSchedule.summary.trim()
              ? { summary: rawSchedule.summary.trim() }
              : {}),
            ...(typeof rawSchedule.nextRunAt === 'string' && rawSchedule.nextRunAt.trim()
              ? { nextRunAt: rawSchedule.nextRunAt.trim() }
              : {}),
            ...(rawSchedule.paused === true ? { paused: true } : {}),
          }
        : undefined;

      const startMode =
        body.startMode === 'triage'
          ? 'triage'
          : body.startMode === 'later'
            ? 'later'
            : scheduleBinding && body.startMode !== 'running'
              ? 'later'
              : 'running';
      const snoozeAction: SnoozeAction | undefined =
        body.snoozeAction === 'wake_worker' ? 'wake_worker' : body.snoozeAction === 'notify' ? 'notify' : undefined;

      let task = await router.createTask({
        title,
        prompt,
        description,
        cwd: typeof body.cwd === 'string' ? body.cwd : undefined,
        deadline: typeof body.deadline === 'string' ? body.deadline : undefined,
        nextNudgeAt: typeof body.nextNudgeAt === 'string' ? body.nextNudgeAt : undefined,
        snoozeAction,
        schedule: scheduleBinding,
        priority: typeof body.priority === 'number' && Number.isFinite(body.priority) ? body.priority : undefined,
        model,
        skills: Array.isArray(body.skills) ? body.skills.map(String).filter(Boolean) : undefined,
        startMode,
      });

      // When native dsh-schedule timing is supplied, create & bind the native schedule to this task's session.
      if (rawSchedule?.timing && scheduleBinding) {
        const svc = this.options.getScheduleService?.() ?? getOptionalService(this.options.ctx, 'schedule');
        if (svc) {
          const createdSched = (await svc.remoteCreate({
            title,
            prompt,
            timing: rawSchedule.timing,
            target: { kind: 'session', sessionId: task.sessionId },
          })) as { id?: string; scheduledAt?: string };
          if (createdSched?.id) {
            task = await router.updateTaskFields(task.id, {
              schedule: {
                ...scheduleBinding,
                scheduleId: createdSched.id,
                ...(createdSched.scheduledAt ? { nextRunAt: createdSched.scheduledAt } : {}),
              },
            });
          }
        }
      }

      sendJson(res, 201, { task });
      return;
    }

    const parts = subPath.split('/').filter(Boolean); // ['tasks', id, action?]
    const taskId = parts[1];
    const action = parts[2];
    if (!taskId) {
      sendJson(res, 404, { error: 'task-id-missing' });
      return;
    }

    if (method === 'PATCH' && !action) {
      const body = await readJsonBody(req);
      delete body.id;
      delete body.sessionId;
      delete body.createdAt;
      delete body.running;
      delete body.column;
      if (typeof body.model === 'string') {
        const spec = await router.resolveModelSpec(body.model);
        if (spec) {
          body.model =
            typeof body.reasoningEffort === 'string' && body.reasoningEffort.trim()
              ? { ...spec, reasoningEffort: body.reasoningEffort.trim() }
              : spec;
        } else {
          delete body.model;
        }
      }
      delete body.reasoningEffort;
      const task = await router.updateTaskFields(taskId, body);
      sendJson(res, 200, { task });
      return;
    }

    if (method === 'DELETE' && !action) {
      if (!router.deleteTask(taskId)) throw new HttpError(404, `Task not found: ${taskId}`);
      sendJson(res, 200, { deleted: true, id: taskId });
      return;
    }

    if (method === 'POST' && action === 'complete') {
      const body = await readJsonBody(req);
      sendJson(res, 200, { task: router.completeTask(taskId, { forceArchive: body.forceArchive === true }) });
      return;
    }
    if (method === 'POST' && action === 'reopen') {
      const body = await readJsonBody(req);
      sendJson(res, 200, { task: router.reopenTask(taskId, Object.keys(body).length ? body : undefined) });
      return;
    }
    if (method === 'POST' && action === 'snooze') {
      const body = await readJsonBody(req);
      const until = asNonEmpty(body.until, 'until');
      const snoozeAction: SnoozeAction = body.action === 'wake_worker' ? 'wake_worker' : 'notify';
      sendJson(res, 200, { task: router.snoozeTask(taskId, until, snoozeAction) });
      return;
    }
    if (method === 'POST' && action === 'wake') {
      const body = await readJsonBody(req);
      sendJson(res, 200, {
        task: await router.wakeTask(taskId, typeof body.prompt === 'string' ? body.prompt : undefined),
      });
      return;
    }
    if (method === 'POST' && action === 'option') {
      const body = await readJsonBody(req);
      sendJson(res, 200, { task: await router.answerTaskOption(taskId, asNonEmpty(body.option, 'option')) });
      return;
    }
    if (method === 'POST' && action === 'reply') {
      const body = await readJsonBody(req);
      const mode: DshPromptMode = body.mode === 'steer' ? 'steer' : 'queue';
      sendJson(res, 200, { task: await router.sendToTask(taskId, asNonEmpty(body.text, 'text'), mode) });
      return;
    }
    if (method === 'GET' && action === 'tail') {
      const limit = Number(url.searchParams.get('limit') || '6');
      const data = await router.readTaskTail(
        taskId,
        Number.isFinite(limit) && limit > 0 ? Math.min(20, limit) : 6,
      );
      sendJson(res, 200, data);
      return;
    }
    if (method === 'POST' && action === 'retry') {
      const body = await readJsonBody(req);
      sendJson(res, 200, {
        task: await router.retryTask(taskId, typeof body.prompt === 'string' ? body.prompt : undefined),
      });
      return;
    }

    sendJson(res, 404, { error: 'task-route-not-found' });
  }

  private async handleMemoryRoute(
    method: string,
    subPath: string,
    url: URL,
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    const { memory, router } = this.options;

    if (method === 'GET' && subPath === '/memory') {
      const [gitHistory, audit] = await Promise.all([
        memory.listGitHistoryAsync(15),
        memory.auditLongTermAsync(),
      ]);
      sendJson(res, 200, {
        candidates: memory.listCandidates(),
        formal: memory.listFormal(),
        files: memory.listMarkdownIndex(),
        proposals: memory.listProposals('pending'),
        gitHistory,
        audit,
        workspaceProfiles: router.listWorkspaceProfileStatuses(),
      });
      return;
    }

    if (method === 'GET' && subPath === '/memory/files') {
      const [gitHistory, audit] = await Promise.all([
        memory.listGitHistoryAsync(20),
        memory.auditLongTermAsync(),
      ]);
      sendJson(res, 200, {
        files: memory.listMarkdownIndex(),
        proposals: memory.listProposals('pending'),
        archivedProposals: memory.listProposals('archived', 20),
        gitHistory,
        audit,
        workspaceProfiles: router.listWorkspaceProfileStatuses(),
      });
      return;
    }

    if (method === 'GET' && subPath === '/memory/audit') {
      sendJson(res, 200, { audit: await memory.auditLongTermAsync() });
      return;
    }

    if (method === 'POST' && subPath === '/memory/audit/revert') {
      const audit = memory.revertLongTermDirty();
      router.notifyExternalChange('memory-audit-reverted');
      sendJson(res, 200, { audit });
      return;
    }

    if (method === 'POST' && subPath === '/memory/audit/commit') {
      const body = await readJsonBody(req);
      const message = typeof body.message === 'string' ? body.message : undefined;
      const resCommit = memory.acknowledgeLongTermDirty(message);
      router.notifyExternalChange('memory-audit-committed');
      sendJson(res, 200, resCommit);
      return;
    }

    if (method === 'POST' && subPath === '/memory/workspace-profile') {
      const body = await readJsonBody(req);
      const cwd = asNonEmpty(body.cwd, 'cwd');
      const title = typeof body.title === 'string' ? body.title : undefined;
      let model: ModelSelectionSpec | undefined;
      if (typeof body.model === 'string' || (body.model && typeof body.model === 'object')) {
        model = await router.resolveModelSpec(body.model as string | ModelSelectionSpec);
      }
      const created = await router.requestWorkspaceProfileProposal(cwd, { title, model });
      sendJson(res, 201, created);
      return;
    }

    if (method === 'GET' && subPath === '/memory/file') {
      const relPath = asNonEmpty(url.searchParams.get('path'), 'path');
      const file = memory.readMarkdownFile(relPath);
      if (!file) throw new HttpError(404, `Memory markdown file not found: ${relPath}`);
      sendJson(res, 200, file);
      return;
    }

    if (method === 'PUT' && subPath === '/memory/file') {
      const body = await readJsonBody(req);
      const relPath = asNonEmpty(body.path, 'path');
      const content = typeof body.content === 'string' ? body.content : '';
      const message = typeof body.message === 'string' ? body.message : undefined;
      const saved = memory.writeMarkdownFile(relPath, content, message);
      router.notifyExternalChange('memory-file-saved');
      sendJson(res, 200, saved);
      return;
    }

    if (method === 'GET' && subPath === '/memory/search') {
      const q = asNonEmpty(url.searchParams.get('q'), 'q');
      const cwd = url.searchParams.get('cwd')?.trim() || undefined;
      const limit = Number(url.searchParams.get('limit') || '10');
      sendJson(res, 200, {
        hits: memory.search(q, { cwd, limit: Number.isFinite(limit) && limit > 0 ? Math.min(30, limit) : 10 }),
      });
      return;
    }

    if (method === 'POST' && subPath === '/memory/tidy') {
      const result = memory.tidyMemories();
      router.notifyExternalChange('memory-tidied');
      sendJson(res, 200, { result });
      return;
    }

    if (method === 'POST' && subPath === '/memory/distill') {
      const body = await readJsonBody(req);
      let modelOverride: ModelSelectionSpec | undefined;
      if (typeof body.model === 'string' || (body.model && typeof body.model === 'object')) {
        modelOverride = await router.resolveModelSpec(body.model as string | ModelSelectionSpec);
      }

      const agents = (this.options.ctx.agents.list?.() ?? []).filter(
        (agent) => !isTriageSessionId(agent.id) && !isDistillSessionId(agent.id),
      );
      const sources: Array<{
        sessionId: string;
        title: string;
        isMaster: boolean;
        cwd?: string;
        turns: ReturnType<typeof extractTurns>;
      }> = [];
      for (const agent of agents) {
        const turns = extractTurns(agent.session.snapshotEvents());
        if (!turns.length) continue;
        const isMaster = agent.id === router.masterSessionId;
        const task = isMaster ? undefined : this.options.store.getTaskBySession(agent.id);
        sources.push({
          sessionId: agent.id,
          title: isMaster ? '总管对话' : task?.title ?? agent.id,
          isMaster,
          cwd: task?.cwd,
          turns,
        });
      }

      if (!sources.length) {
        sendJson(res, 200, { sessionsChecked: 0, candidatesAdded: 0, mode: 'nothing-to-distill' });
        return;
      }

      if (memory.hasExternalDistiller()) {
        let candidatesAdded = 0;
        for (const src of sources) {
          const resDistill = await memory.distillTranscript(src.sessionId, src.title, src.turns, {
            isMaster: src.isMaster,
            cwd: src.cwd,
          });
          candidatesAdded += resDistill.candidatesAdded;
        }
        if (candidatesAdded > 0) router.notifyExternalChange('memory-candidate');
        sendJson(res, 200, { sessionsChecked: sources.length, candidatesAdded, mode: 'external-distiller' });
        return;
      }

      const launched = await router.runEphemeralDistill(sources, { model: modelOverride });
      sendJson(res, 200, {
        ...launched,
        candidatesAdded: 0,
        mode: 'ephemeral-session',
      });
      return;
    }

    if (method === 'POST' && subPath === '/memory/proposals') {
      const body = await readJsonBody(req);
      const rawAction = body.action;
      const action: MemoryProposalAction =
        rawAction === 'replace_section' || rawAction === 'new_file' ? rawAction : 'append';
      const card = memory.createProposal({
        sourceSession: typeof body.sourceSession === 'string' && body.sourceSession.trim() ? body.sourceSession.trim() : '手动提案',
        suggestedTarget: asNonEmpty(body.suggestedTarget, 'suggestedTarget'),
        suggestedSection: typeof body.suggestedSection === 'string' ? body.suggestedSection : undefined,
        action,
        content: asNonEmpty(body.content, 'content'),
        evidence: typeof body.evidence === 'string' ? body.evidence : undefined,
      });
      router.notifyExternalChange('memory-candidate');
      sendJson(res, 201, { card });
      return;
    }

    const parts = subPath.split('/').filter(Boolean); // ['memory', 'candidates'|'formal'|'proposals', id?, action?]
    if (parts[1] === 'proposals' && parts[2]) {
      const candId = parts[2];
      if (method === 'POST' && parts[3] === 'approve') {
        const body = await readJsonBody(req);
        const rawAction = body.action;
        const action: MemoryProposalAction | undefined =
          rawAction === 'append' || rawAction === 'replace_section' || rawAction === 'new_file' ? rawAction : undefined;
        const result = memory.approveProposal(candId, {
          target: typeof body.target === 'string' ? body.target : undefined,
          section: typeof body.section === 'string' ? body.section : undefined,
          action,
          content: typeof body.content === 'string' ? body.content : undefined,
        });
        router.notifyExternalChange('memory-proposal-approved');
        sendJson(res, 200, result);
        return;
      }
      if (method === 'POST' && parts[3] === 'reject') {
        const card = memory.rejectProposal(candId);
        router.notifyExternalChange('memory-proposal-rejected');
        sendJson(res, 200, { card });
        return;
      }
    }

    if (method === 'POST' && subPath === '/memory/candidates') {
      const body = await readJsonBody(req);
      const result = memory.proposeCandidate({
        content: asNonEmpty(body.content, 'content'),
        source: typeof body.source === 'string' && body.source.trim() ? body.source.trim() : '手动添加候选',
        suggestedLayer:
          body.suggestedLayer === 'master' || body.suggestedLayer === 'all-projects' || body.suggestedLayer === 'project'
            ? body.suggestedLayer
            : undefined,
        suggestedProject: typeof body.suggestedProject === 'string' ? body.suggestedProject : undefined,
      });
      router.notifyExternalChange('memory-candidate');
      sendJson(res, 201, result);
      return;
    }

    if (parts[1] === 'candidates' && parts[2]) {
      const candId = parts[2];
      if (method === 'POST' && parts[3] === 'promote') {
        const body = await readJsonBody(req);
        const result = memory.promoteCandidate(candId, {
          layer: parseLayer(body.layer),
          projectCwd: typeof body.projectCwd === 'string' ? body.projectCwd : undefined,
          content: typeof body.content === 'string' ? body.content : undefined,
        });
        router.notifyExternalChange('memory-promoted');
        sendJson(res, 200, result);
        return;
      }
      if (method === 'DELETE' && !parts[3]) {
        const dropped = memory.dropCandidate(candId);
        if (!dropped) throw new HttpError(404, `Memory candidate not found: ${candId}`);
        router.notifyExternalChange('memory-dropped');
        sendJson(res, 200, { deleted: true, candidate: dropped });
        return;
      }
    }

    if (method === 'POST' && subPath === '/memory/formal') {
      const body = await readJsonBody(req);
      const item = memory.addFormal({
        layer: parseLayer(body.layer),
        projectCwd: typeof body.projectCwd === 'string' ? body.projectCwd : undefined,
        content: asNonEmpty(body.content, 'content'),
      });
      router.notifyExternalChange('memory-formal-added');
      sendJson(res, 201, { item });
      return;
    }

    if (parts[1] === 'formal' && parts[2]) {
      const id = parts[2];
      const action = parts[3];
      if (method === 'PATCH' && !action) {
        const body = await readJsonBody(req);
        const item = memory.updateFormal({
          layer: parseLayer(body.layer),
          projectCwd: typeof body.projectCwd === 'string' ? body.projectCwd : undefined,
          id,
          content: asNonEmpty(body.content, 'content'),
        });
        if (!item) throw new HttpError(404, `Formal memory item not found: ${id}`);
        router.notifyExternalChange('memory-formal-updated');
        sendJson(res, 200, { item });
        return;
      }
      if (method === 'DELETE' && !action) {
        const body = await readJsonBody(req);
        const layer = parseLayer(body.layer ?? url.searchParams.get('layer'));
        const projectCwd =
          (typeof body.projectCwd === 'string' ? body.projectCwd : url.searchParams.get('projectCwd')) ?? undefined;
        const removed = memory.deleteFormal({ layer, projectCwd, id });
        if (!removed) throw new HttpError(404, `Formal memory item not found: ${id}`);
        router.notifyExternalChange('memory-formal-deleted');
        sendJson(res, 200, { deleted: true, item: removed });
        return;
      }
      if (method === 'POST' && action === 'demote') {
        const body = await readJsonBody(req);
        const result = memory.demoteToCandidate({
          layer: parseLayer(body.layer),
          projectCwd: typeof body.projectCwd === 'string' ? body.projectCwd : undefined,
          id,
        });
        router.notifyExternalChange('memory-demoted');
        sendJson(res, 200, result);
        return;
      }
    }

    sendJson(res, 404, { error: 'memory-route-not-found' });
  }

  private async handleScheduleRoute(
    method: string,
    subPath: string,
    url: URL,
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    const svc = this.options.getScheduleService?.() ?? getOptionalService(this.options.ctx, 'schedule');
    if (!svc) {
      sendJson(res, 501, { available: false, error: 'schedule-service-unavailable' });
      return;
    }

    const { ctx, router, store } = this.options;
    const annotate = (raw: unknown, taskBySession?: ReadonlyMap<string, { id: string; title: string }>) => {
      const entry = raw as { target?: { sessionId?: string } };
      const targetSessionId = entry?.target?.sessionId;
      const linkedTask = targetSessionId
        ? taskBySession
          ? taskBySession.get(targetSessionId)
          : store.getTaskBySession(targetSessionId)
        : undefined;
      return {
        ...(entry && typeof entry === 'object' ? entry : {}),
        isMasterTarget: targetSessionId === router.masterSessionId,
        ...(linkedTask ? { linkedTaskId: linkedTask.id, linkedTaskTitle: linkedTask.title } : {}),
      };
    };

    if (method === 'GET' && subPath === '/schedules') {
      const rawItems = await svc.catalog();
      const taskBySession = rawItems.length
        ? new Map(store.listTasks().map((task) => [task.sessionId, { id: task.id, title: task.title }]))
        : undefined;
      const items = rawItems.map((raw) => annotate(raw, taskBySession));
      sendJson(res, 200, { available: true, items });
      return;
    }

    if (method === 'POST' && subPath === '/schedules') {
      const body = await readJsonBody(req);
      if ((body.target as { kind?: unknown } | undefined)?.kind === 'master') {
        // Only initialize Master when it is neither live nor persisted on disk; dsh-schedule
        // validates stored sessions via sessionPersistence.stat without acquiring a write handle.
        const isLive = Boolean(ctx.agents.get(router.masterSessionId));
        const persistence = getOptionalService(ctx, 'sessionPersistence');
        const isPersisted =
          isLive || Boolean(await persistence?.stat?.(router.masterSessionId).catch(() => undefined));
        if (!isPersisted) {
          await router.ensureMaster();
        }
        body.target = { kind: 'session', sessionId: router.masterSessionId };
      }
      const created = await svc.remoteCreate(body);
      router.notifyExternalChange('schedule-created');
      sendJson(res, 201, { item: annotate(created) });
      return;
    }

    const parts = subPath.split('/').filter(Boolean); // ['schedules', id, action?]
    const id = parts[1];
    const action = parts[2];
    if (!id) {
      sendJson(res, 404, { error: 'schedule-id-missing' });
      return;
    }

    if (method === 'PATCH' && !action) {
      const body = await readJsonBody(req);
      const expectedUpdatedAt =
        typeof body.expectedUpdatedAt === 'string' || body.expectedUpdatedAt === null ? body.expectedUpdatedAt : undefined;
      const patch =
        body.patch && typeof body.patch === 'object' && !Array.isArray(body.patch)
          ? (body.patch as Record<string, unknown>)
          : Object.fromEntries(Object.entries(body).filter(([k]) => k !== 'expectedUpdatedAt'));
      const result = await svc.remoteEdit({
        id,
        action: 'update',
        patch,
        ...(expectedUpdatedAt !== undefined ? { expectedUpdatedAt } : {}),
      });
      router.notifyExternalChange('schedule-updated');
      sendJson(res, 200, { item: annotate(result) });
      return;
    }

    if (method === 'DELETE' && !action) {
      const body = await readJsonBody(req);
      const expectedUpdatedAt =
        typeof body.expectedUpdatedAt === 'string'
          ? body.expectedUpdatedAt
          : url.searchParams.get('expectedUpdatedAt') ?? undefined;
      const result = await svc.remoteEdit({
        id,
        action: 'delete',
        ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
      });
      router.notifyExternalChange('schedule-deleted');
      sendJson(res, 200, { result });
      return;
    }

    if (method === 'POST' && action === 'run') {
      if (!svc.run) {
        sendJson(res, 501, { error: 'schedule-run-unsupported' });
        return;
      }
      const result = await svc.run({ id });
      router.notifyExternalChange('schedule-run');
      sendJson(res, 200, { result });
      return;
    }

    sendJson(res, 404, { error: 'schedule-route-not-found' });
  }
}
