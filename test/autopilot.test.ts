import {
  buildScheduleTimingPayload,
  defaultScheduleFormDraft,
  scheduleToFormDraft,
  zonedReminderIso,
  formatScheduleRule,
  formatRelativeScheduleTime,
  isOneShotSchedule,
  type NativeSchedule,
  type ScheduleTarget,
} from '../src/schedule.ts';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  AutopilotStore,
  createAutopilot,
  checkRequestTrust,
  extractSessionDiagnostics,
  MemoryManager,
  projectKeyForCwd,
  inject,
  isQuietTime,
  MEMORY_SOFT_PRIOR_DISCLAIMER,
  type DshAgent,
  type DshContext,
  type DshPeerScope,
  type DshScheduleService,
  type DshSessionEvent,
  type DshSessionPromptRequest,
  type DshToolSpec,
  type ModelSelectionSpec,
} from '../src/index.ts';

interface RecordedPrompt {
  requestId: string;
  text: string;
  mode: 'queue' | 'steer';
  hadSignal: boolean;
}

interface FakeAgent extends DshAgent {
  title: string;
  status: 'idle' | 'running';
  selectedModel?: ModelSelectionSpec;
  events: DshSessionEvent[];
  prompts: RecordedPrompt[];
  sections: Map<string, () => string>;
  sectionOrders: Map<string, number>;
  tools: Map<string, DshToolSpec>;
}

function createFakeDshContext(options?: {
  connectionAdmit?: (req: unknown) => { rejection?: number; peer?: DshPeerScope } | undefined;
  scheduleService?: DshScheduleService;
}) {
  const agents = new Map<string, FakeAgent>();
  const pinnedSessionIds: string[] = [];
  const unpinnedSessionIds: string[] = [];
  const deletedSessionIds: string[] = [];
  const createdWorkspaces: string[] = [];
  const listeners = new Map<string, Set<(payload: unknown) => unknown>>();
  const effectCleanups: Array<() => void> = [];
  const modelSelections: Array<ModelSelectionSpec & { sessionId: string }> = [];

  const emit = (event: string, payload?: unknown) => {
    for (const fn of listeners.get(event) ?? []) fn(payload);
  };

  const disposeFiber = () => {
    for (const cleanup of effectCleanups.splice(0).reverse()) cleanup();
  };

  const makeAgent = (id: string): FakeAgent => {
    const sections = new Map<string, () => string>();
    const sectionOrders = new Map<string, number>();
    const tools = new Map<string, DshToolSpec>();
    const events: DshSessionEvent[] = [];
    const prompts: RecordedPrompt[] = [];
    const agent: FakeAgent = {
      id,
      title: id,
      status: 'idle',
      events,
      prompts,
      sections,
      sectionOrders,
      tools,
      model: {
        current: () => agent.selectedModel,
        select: (sel) => {
          agent.selectedModel = { ...sel };
        },
      },
      session: {
        snapshotEvents: () => events,
      },
      ctx: {
        systemPrompt: {
          section: (opts) => {
            sections.set(opts.name, () => opts.text());
            sectionOrders.set(opts.name, opts.order);
            return () => {
              sections.delete(opts.name);
              sectionOrders.delete(opts.name);
            };
          },
        },
        tools: {
          restrict: ({ allow }) => {
            assert.deepEqual(allow, [], 'distiller must hide all inherited global tools');
            return () => {};
          },
          register: (spec) => {
            tools.set(spec.name, spec);
            return () => {
              tools.delete(spec.name);
            };
          },
        },
      },
    };
    return agent;
  };

  const services = new Map<string, unknown>();
  if (options?.scheduleService) services.set('schedule', options.scheduleService);
  if (options?.connectionAdmit) services.set('connection', { admit: options.connectionAdmit });

  const ctx: DshContext = {
    agents: {
      get: (id) => agents.get(id),
      list: () => [...agents.values()],
    },
    get: (serviceName) => services.get(serviceName),
    effect: (execute) => {
      const cleanup = execute();
      if (typeof cleanup === 'function') effectCleanups.push(cleanup);
    },
    workspaceRegistry: {
      create: async (cwd) => {
        createdWorkspaces.push(cwd);
        return { id: `ws:${cwd}` };
      },
      list: () => [
        { id: 'ws:default', path: '/tmp/proj-a', title: 'proj-a' },
        ...createdWorkspaces.map((cwd) => ({ id: `ws:${cwd}`, path: cwd, title: cwd.split('/').pop() })),
      ],
      pinSession: async (sessionId) => {
        pinnedSessionIds.push(sessionId);
      },
      unpinSession: async (sessionId) => {
        unpinnedSessionIds.push(sessionId);
      },
    },
    skills: {
      list: async () => [
        { name: 'git-review', description: 'Review git diffs', source: 'user-dsh' },
        { name: 'paper-notes', description: 'Summarize papers', source: 'bundled' },
      ],
    },
    sessionController: {
      resolveAgent: async (sessionId) => {
        const found = agents.get(sessionId);
        return found ? { agent: found } : { error: { code: 'session/not-found' } };
      },
      create: async ({ sessionId }) => {
        const agent = makeAgent(sessionId);
        agents.set(sessionId, agent);
        emit('agent/created', { agent });
        return { sessionId };
      },
      rename: async ({ sessionId, title }) => {
        const found = agents.get(sessionId);
        if (found) found.title = title;
      },
      delete: async ({ sessionId }) => {
        deletedSessionIds.push(sessionId);
        const found = agents.get(sessionId);
        if (found) {
          agents.delete(sessionId);
          emit('agent/disposed', { agent: found });
        }
      },
      selectModel: async (req) => {
        modelSelections.push(req);
        const found = agents.get(req.sessionId);
        const selected = {
          provider: req.provider,
          model: req.model,
          ...(req.reasoningEffort ? { reasoningEffort: req.reasoningEffort } : {}),
        };
        if (found) found.selectedModel = selected;
        return { selected };
      },
      modelCatalog: async () => ({
        default: { provider: 'deepseek-official', model: 'deepseek-flash' },
        routableProviders: ['deepseek-official'],
        groups: [
          {
            id: 'deepseek-official',
            name: 'DeepSeek Official',
            models: [
              { id: 'deepseek-flash', name: 'DeepSeek Flash' },
              { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner' },
            ],
          },
        ],
        failures: [],
      }),
      prompt: async (request: DshSessionPromptRequest, signal: AbortSignal) => {
        // Mirror real @deepseek-ai/dsh 0.2.2-rc.5 SessionController.prompt contract strictly.
        assert.ok(signal instanceof AbortSignal, 'sessionController.prompt requires an AbortSignal second argument');
        signal.throwIfAborted();
        assert.equal(typeof request.requestId, 'string');
        assert.ok(request.requestId.length > 0, 'requestId must be non-empty');
        assert.ok(request.mode === 'queue' || request.mode === 'steer', `unsupported mode: ${String(request.mode)}`);
        assert.ok(Array.isArray(request.content) && request.content.length > 0, 'content must be non-empty array');

        const found = agents.get(request.sessionId);
        if (!found) throw new Error(`Missing fake session: ${request.sessionId}`);
        const text = request.content.map((part) => part.text).join('\n');
        found.prompts.push({
          requestId: request.requestId,
          text,
          mode: request.mode,
          hadSignal: signal instanceof AbortSignal,
        });
        found.events.push({
          type: 'user/message',
          seq: found.events.length,
          time: Date.now(),
          data: {
            id: `msg-${found.events.length}`,
            role: 'user',
            content: [{ type: 'text', text }],
            source: { kind: 'user', rpcId: request.requestId },
          },
        });
        return { accepted: true };
      },
    },
    on: ((event: string, listener: (payload: unknown) => unknown) => {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(listener);
      return () => {
        listeners.get(event)?.delete(listener);
      };
    }) as DshContext['on'],
  };

  return { ctx, agents, pinnedSessionIds, unpinnedSessionIds, deletedSessionIds, createdWorkspaces, modelSelections, services, emit, disposeFiber };
}

test('task routing, worker idle fallback (without unnecessary master wakeup), and candidate-only 3-layer memory with soft prior', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-'));
  try {
    const { ctx, agents, pinnedSessionIds, unpinnedSessionIds, createdWorkspaces, emit, disposeFiber } = createFakeDshContext();
    const currentTime = new Date('2026-12-01T10:00:00+08:00');
    const distilledInputs: string[] = [];

    const app = createAutopilot(ctx, {
      stateDir: dir,
      defaultCwd: '/tmp/proj-a',
      now: () => currentTime,
      memoryDistiller: {
        enabled: true,
        distill: async ({ taskTitle, transcript }) => {
          distilledInputs.push(`${taskTitle}:${transcript}`);
          return {
            profileAdditions: ['Prefers concise Markdown tables for weekly reports'],
            notes: [{ topic: 'Paper Experiments', content: 'Baseline accuracy reached 88.4% on GPU-2.', layer: 'project' }],
          };
        },
      },
    });

    const master = (await app.router.ensureMaster()) as FakeAgent;
    // Master binds to its dedicated stateDir (not user's home/defaultCwd), does NOT pin itself,
    // and is excluded from user-facing project workspaces.
    assert.equal(createdWorkspaces[0], dir);
    assert.equal(pinnedSessionIds.length, 0);
    assert.deepEqual(unpinnedSessionIds, ['autopilot-master']);
    assert.equal(
      app.router.listWorkspaces().some((w) => w.path === dir),
      false,
      'Master internal stateDir must be excluded from user workspace list',
    );
    assert.ok(master.tools.has('autopilot_task_create'));
    assert.ok(master.tools.has('autopilot_memory_propose'));
    assert.ok(master.tools.has('autopilot_memory_find'));
    assert.ok(master.tools.has('autopilot_runtime_write'));
    assert.equal(master.tools.has('autopilot_memory_search'), false);
    assert.equal(master.tools.has('autopilot_memory_save'), false);

    // Master prompt always carries soft-prior disclaimer at context-creation time.
    const initialMasterPrompt = master.sections.get('dsh-autopilot')!();
    assert.match(initialMasterPrompt, new RegExp(MEMORY_SOFT_PRIOR_DISCLAIMER.slice(0, 12)));
    assert.match(initialMasterPrompt, /Start Quiet/);

    const createTool = master.tools.get('autopilot_task_create')!;
    const created = (await createTool.execute(
      {
        title: '补跑开题实验数据',
        prompt: '先检查 gpu-2 的日志并整理成实验对比表',
        cwd: '/tmp/proj-a',
        deadline: '2026-12-03T18:00:00+08:00',
        nextNudgeAt: '2026-12-01T14:00:00+08:00',
      },
      {},
    )) as { task: { id: string; sessionId: string } };

    const worker = agents.get(created.task.sessionId)!;
    assert.ok(worker, 'worker session should be created in DSH');
    assert.equal(worker.title, '补跑开题实验数据');
    assert.equal(worker.tools.has('autopilot_report'), true);
    assert.equal(worker.tools.has('autopilot_task_create'), false);
    assert.equal(worker.tools.has('autopilot_memory_propose'), true);
    assert.equal(worker.prompts.length, 1);

    assert.deepEqual([...inject], ['agents', 'sessionController', 'workspaceRegistry']);

    // Simulate canonical DSH events (including runtime-context snapshot, assistant/attempt, and reasoning block).
    worker.events.push(
      {
        type: 'user/message',
        seq: worker.events.length,
        time: Date.now(),
        data: {
          id: 'ctx-snap-1',
          role: 'user',
          content: [{ type: 'text', text: 'Current runtime context. Working directory: /tmp' }],
          source: { kind: 'runtime-context', form: 'snapshot' },
        },
      },
      {
        type: 'assistant/attempt',
        seq: worker.events.length + 1,
        time: Date.now(),
        data: { turn: 1, step: 1, stream: [] },
      },
      {
        type: 'assistant/message',
        seq: worker.events.length + 2,
        time: Date.now(),
        data: {
          turn: 1,
          step: 1,
          stream: [],
          message: {
            id: 'asst-1',
            role: 'assistant',
            content: [
              { type: 'reasoning', text: 'INTERNAL_THOUGHT_SHOULD_NOT_LEAK' },
              { type: 'text', text: '已检查完日志，Baseline 准确率 88.4%，整理好了表格草稿。' },
            ],
            source: { kind: 'model', provider: 'test', model: 'test-model' },
          },
        },
      },
    );
    emit('agent/status', { agent: worker, status: 'idle' });
    await new Promise((r) => setTimeout(r, 25));

    // Default v0.3: card surfaces directly into needs_you without waking Master (0 extra Master tokens).
    assert.equal(master.prompts.length, 0);
    const taskView = app.router.getTaskView(created.task.id)!;
    assert.equal(taskView.column, 'needs_you');
    assert.equal(taskView.attention, true);
    assert.equal(taskView.attentionReason, 'completed');
    assert.match(taskView.summary, /88\.4%/);
    assert.doesNotMatch(taskView.summary, /INTERNAL_THOUGHT_SHOULD_NOT_LEAK/);

    const readTool = master.tools.get('autopilot_task_read')!;
    const tail = (await readTool.execute({ taskId: created.task.id, limit: 6 }, {})) as {
      turns: Array<{ role: string; text: string }>;
    };
    assert.equal(tail.turns.length, 2);
    assert.doesNotMatch(tail.turns[1]!.text, /INTERNAL_THOUGHT_SHOULD_NOT_LEAK/);

    // Distilled memories land ONLY in inbox/pending (never directly in formal memory).
    assert.equal(distilledInputs.length, 1);
    const candidates = app.memory.listCandidates();
    assert.equal(candidates.length, 2);
    assert.equal(app.memory.listFormal().allProjects.length, 0);
    assert.equal(app.memory.listFormal().projects.length, 0);

    // Promote candidate 1 -> all-projects, candidate 2 -> project(/tmp/proj-a), add one master memory.
    const candAll = candidates.find((c) => c.content.includes('Markdown tables'))!;
    const candProj = candidates.find((c) => c.content.includes('88.4%'))!;
    app.memory.promoteCandidate(candAll.id, { layer: 'all-projects' });
    const promotedProj = app.memory.promoteCandidate(candProj.id, { layer: 'project', projectCwd: '/tmp/proj-a' });
    app.memory.addFormal({ layer: 'master', content: 'MASTER_ONLY_ROUTING_RULE' });

    assert.equal(app.memory.listCandidates().length, 0);
    assert.equal(app.memory.search('88.4%', { cwd: '/tmp/proj-a', includeMaster: false }).length, 1);

    // Verify layer isolation & soft-prior disclaimer in context builders:
    const masterMemBlock = app.memory.buildContextMemoryBlock('master');
    assert.match(masterMemBlock, /MASTER_ONLY_ROUTING_RULE/);
    assert.match(masterMemBlock, /Markdown tables/);
    assert.doesNotMatch(masterMemBlock, /88\.4%/);

    const workerMemBlock = app.memory.buildContextMemoryBlock('worker', '/tmp/proj-a');
    assert.match(workerMemBlock, /Markdown tables/);
    assert.match(workerMemBlock, /88\.4%/);
    assert.doesNotMatch(workerMemBlock, /MASTER_ONLY_ROUTING_RULE/);
    assert.match(workerMemBlock, new RegExp(MEMORY_SOFT_PRIOR_DISCLAIMER.slice(0, 12)));

    // Verify demoting a formal memory back into inbox/pending works seamlessly.
    const demoted = app.memory.demoteToCandidate({
      layer: 'project',
      projectCwd: '/tmp/proj-a',
      id: promotedProj.item.id,
    });
    assert.equal(demoted.candidate.suggestedLayer, 'project');
    assert.equal(app.memory.listFormal().projects[0]!.items.length, 0);
    assert.equal(app.memory.listCandidates().length, 1);

    disposeFiber();
    assert.equal(master.tools.size, 0);
    assert.equal(master.sections.size, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('autopilot_report structured buttons, live running projection, agent/error capture, verbal model selection, and 0-token actions', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-v3-'));
  try {
    const { ctx, agents, modelSelections, emit } = createFakeDshContext();
    const currentTime = new Date('2026-12-03T10:00:00+08:00');
    const app = createAutopilot(ctx, { stateDir: dir, now: () => currentTime });

    const master = (await app.router.ensureMaster()) as FakeAgent;
    const createTool = master.tools.get('autopilot_task_create')!;
    const created = (await createTool.execute(
      {
        title: '排查模型路由问题',
        prompt: '排查为什么超时',
        model: 'deepseek-reasoner',
        priority: 2,
        skills: ['git-review'],
      },
      {},
    )) as { task: { id: string; sessionId: string; model?: ModelSelectionSpec; column: string } };

    // Verbal model selection resolved bare "deepseek-reasoner" via modelCatalog() -> deepseek-official.
    assert.equal(created.task.model?.provider, 'deepseek-official');
    assert.equal(created.task.model?.model, 'deepseek-reasoner');
    assert.equal(modelSelections.length, 1);
    assert.equal(modelSelections[0]!.sessionId, created.task.sessionId);

    const worker = agents.get(created.task.sessionId)!;

    // Live running state projects column -> 'running', never written to tasks.json.
    worker.status = 'running';
    emit('agent/status', { agent: worker, status: 'running' });
    assert.equal(app.router.getTaskView(created.task.id)!.running, true);
    assert.equal(app.router.getTaskView(created.task.id)!.column, 'running');
    const diskJson = JSON.parse(readFileSync(app.store.tasksFile, 'utf8')) as { tasks: Array<Record<string, unknown>> };
    assert.equal('running' in diskJson.tasks[0]!, false);
    assert.equal('column' in diskJson.tasks[0]!, false);

    // Worker calls structured report tool mid-turn BEFORE final assistant text arrives.
    const reportTool = worker.tools.get('autopilot_report')!;
    await reportTool.execute(
      {
        status: 'need_input',
        summary: '发现 2 种修法，请点击拍板：',
        ask: '希望如何修改？',
        options: ['方案 A：最小补丁', '方案 B：重构接口'],
        deliverables: ['src/router.ts'],
      },
      {},
    );

    worker.status = 'idle';
    worker.events.push({
      type: 'assistant/message',
      seq: worker.events.length,
      time: Date.now(),
      data: {
        message: {
          role: 'assistant',
          content: [{ type: 'text', text: '我已调用 autopilot_report 汇报完成。' }],
        },
      },
    });
    emit('agent/status', { agent: worker, status: 'idle' });
    await new Promise((r) => setTimeout(r, 20));

    // Structured summary and clickable options MUST be preserved over generic final message.
    const afterReport = app.router.getTaskView(created.task.id)!;
    assert.equal(afterReport.column, 'needs_you');
    assert.equal(afterReport.summary, '发现 2 种修法，请点击拍板：');
    assert.deepEqual(afterReport.options, ['方案 A：最小补丁', '方案 B：重构接口']);
    assert.deepEqual(afterReport.deliverables, ['src/router.ts']);

    // Clicking option sends prompt to worker and clears options/ask.
    const afterPick = await app.router.answerTaskOption(created.task.id, '方案 A：最小补丁');
    assert.equal(afterPick.options, undefined);
    assert.match(worker.prompts.at(-1)!.text, /方案 A：最小补丁/);

    // Simulate agent/error followed by idle transition (real DSH AgentLoop behavior).
    worker.status = 'running';
    emit('agent/status', { agent: worker, status: 'running' });
    emit('agent/error', { agent: worker, turn: 2, step: 1, error: new Error('API 密钥无效') });
    worker.status = 'idle';
    emit('agent/status', { agent: worker, status: 'idle' });
    await new Promise((r) => setTimeout(r, 20));

    const errored = app.router.getTaskView(created.task.id)!;
    assert.equal(errored.column, 'needs_you');
    assert.equal(errored.attentionReason, 'error');
    assert.equal(errored.lastError, 'API 密钥无效');

    // Retry clears lastError, then zero-token Complete & Reopen (Undo).
    const retried = await app.router.retryTask(created.task.id);
    assert.equal(retried.lastError, undefined);
    const doneView = app.router.completeTask(created.task.id);
    assert.equal(doneView.column, 'done');
    const undone = app.router.reopenTask(created.task.id);
    assert.equal(undone.column, 'needs_you');

    app.dispose();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('dual timers, snooze wakeups, and Start Quiet respect quietHours', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-hb-'));
  try {
    const { ctx } = createFakeDshContext();
    let currentTime = new Date('2026-12-01T23:30:00');
    const webhookCalls: Array<{ url: string; body: string }> = [];

    const fakeFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      webhookCalls.push({ url: String(input), body: String(init?.body ?? '') });
      return new Response('ok', { status: 200 });
    }) as typeof fetch;

    const app = createAutopilot(ctx, {
      stateDir: dir,
      triageEnabled: false,
      now: () => currentTime,
      quietHours: { start: '23:00', end: '08:30' },
      defaultNudgeCooldownMinutes: 180,
      schedules: [
        {
          id: 'morning-brief',
          name: '每日待办晨报',
          time: '08:45',
          prompt: '盘点今日待办并决定是否提醒用户。',
        },
      ],
      notify: {
        provider: 'feishu',
        url: 'https://open.feishu.cn/open-apis/bot/v2/hook/test-token',
        webBaseUrl: 'http://127.0.0.1:3000',
      },
      fetchImpl: fakeFetch,
    });

    await app.router.createTask({
      title: '给导师发周报邮件',
      prompt: '先按上周格式起草一份周报邮件',
      nextNudgeAt: new Date('2026-12-01T22:00:00').toISOString(),
    });

    const snoozed = await app.router.createTask({
      title: '明天提醒我看训练曲线',
      prompt: '检查 loss',
      startMode: 'later',
      nextNudgeAt: new Date('2026-12-02T09:00:00').toISOString(),
    });
    assert.equal(snoozed.column, 'later');

    // 1) Quiet hours (23:30)
    assert.equal(isQuietTime(currentTime, { start: '23:00', end: '08:30' }), true);
    const quietTick = await app.heartbeat.tick();
    assert.equal(quietTick.skipped, 'quiet-hours');
    assert.equal(webhookCalls.length, 0);

    const master = (await app.router.ensureMaster()) as FakeAgent;
    const notifyTool = master.tools.get('autopilot_notify_user')!;
    const blockedPush = (await notifyTool.execute(
      { title: '测试推送', body: '安静时段不应发送' },
      {},
    )) as { sent: boolean; reason?: string };
    assert.equal(blockedPush.sent, false);
    assert.equal(blockedPush.reason, 'quiet-hours');

    // 2) Next morning (09:00) -> follow-up, standing schedule, AND snoozed wakeup fire cleanly.
    currentTime = new Date('2026-12-02T09:00:00');
    const morningTick = await app.heartbeat.tick();
    assert.equal(morningTick.nudgedTaskIds.length, 1);
    assert.deepEqual(morningTick.wokenSnoozedIds, [snoozed.id]);
    assert.deepEqual(morningTick.firedScheduleIds, ['morning-brief']);
    assert.equal(morningTick.drainedEvents, 2);
    assert.equal(app.router.getTaskView(snoozed.id)!.column, 'needs_you');
    assert.equal(app.router.getTaskView(snoozed.id)!.attentionReason, 'followup');

    assert.equal(master.prompts.length, 1);
    assert.match(master.prompts[0]!.text, /followup/);
    assert.match(master.prompts[0]!.text, /schedule/);

    const sentPush = (await notifyTool.execute(
      { title: '周报草稿已就绪', body: '已按上周格式起草好，点开确认即可发送。' },
      {},
    )) as { sent: boolean };
    assert.equal(sentPush.sent, true);
    assert.equal(webhookCalls.length, 1);

    const secondTick = await app.heartbeat.tick();
    assert.equal(secondTick.skipped, 'nothing-due');

    app.dispose();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('EventInbox deduplicates pending external events and batches sequential delivery', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-inbox-'));
  try {
    const { ctx, agents } = createFakeDshContext();
    const app = createAutopilot(ctx, {
      stateDir: dir,
      triageEnabled: false,
      now: () => new Date('2026-12-02T11:00:00+08:00'),
    });

    const first = app.inbox.enqueue({
      dedupeKey: 'gpu-job:exp-42:done',
      kind: 'external',
      title: 'GPU-2 训练结束',
      body: 'exp-42 准确率 89.1%',
    });
    const duplicate = app.inbox.enqueue({
      dedupeKey: 'gpu-job:exp-42:done',
      kind: 'external',
      title: 'GPU-2 训练结束（重复）',
      body: 'duplicate payload',
    });
    const second = app.inbox.enqueue({
      dedupeKey: 'mail:advisor:123',
      kind: 'external',
      title: '导师回复了邮件',
      body: '周四下午 3 点讨论开题',
    });

    assert.equal(first.deduplicated, false);
    assert.equal(duplicate.deduplicated, true);
    assert.equal(second.deduplicated, false);
    assert.equal(app.inbox.pending().length, 2);

    const drainedCount = await app.router.drainInbox();
    assert.equal(drainedCount, 2);
    assert.equal(app.inbox.pending().length, 0);

    const master = agents.get('autopilot-master')!;
    assert.equal(master.prompts.length, 1);
    assert.match(master.prompts[0]!.text, /GPU-2 训练结束/);
    assert.match(master.prompts[0]!.text, /导师回复了邮件/);

    app.dispose();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('HTTP + SSE bridge enforces trust fence, CRUD/memory/schedule routes, and live SSE broadcasts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-http-'));
  const schedules: NativeSchedule[] = [];
  let rejectAuth = false;

  const scheduleService: DshScheduleService = {
    catalog: async () => schedules,
    remoteCreate: async (req) => {
      const entry: NativeSchedule = {
        id: `sched-${schedules.length + 1}`, status: 'active', kind: 'every', everySeconds: 3600,
        title: String(req.title), prompt: String(req.prompt), target: req.target as ScheduleTarget,
        scheduledAt: '2026-12-04T09:00:00+08:00',
      };
      schedules.push(entry);
      return entry;
    },
    remoteEdit: async (req) => {
      const idx = schedules.findIndex((s) => s.id === req.id);
      if (idx < 0) return { id: req.id, code: 'schedule_not_found' };
      if (req.action === 'delete') {
        schedules.splice(idx, 1);
        return { id: req.id, deleted: true };
      }
      schedules[idx] = { ...schedules[idx], ...(req.patch as Record<string, unknown>) };
      return schedules[idx];
    },
    run: async ({ id }) => ({ ran: id }),
  };

  const { ctx, services, emit } = createFakeDshContext({
    scheduleService,
    connectionAdmit: () => (rejectAuth ? { rejection: 401 } : undefined),
  });
  const app = createAutopilot(ctx, {
    stateDir: dir,
    now: () => new Date('2026-12-03T12:00:00+08:00'),
  });

  const server = createServer((req, res) => {
    void app.bridge.handleHttp(req, res);
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}/api/autopilot`;

  try {
    // 1) Connection trust fence returns 401 when connection service rejects
    rejectAuth = true;
    const unauthRes = await fetch(`${baseUrl}/snapshot`);
    assert.equal(unauthRes.status, 401);
    rejectAuth = false;

    // 2) Structural trust fence rejects cross-site / non-loopback Host when connection service is absent
    const savedConn = services.get('connection');
    services.delete('connection');
    const crossSiteRes = await fetch(`${baseUrl}/snapshot`, {
      headers: { 'sec-fetch-site': 'cross-site' },
    });
    assert.equal(crossSiteRes.status, 403);
    const badOriginRes = await fetch(`${baseUrl}/snapshot`, {
      headers: { origin: 'https://evil.example' },
    });
    assert.equal(badOriginRes.status, 403);
    services.set('connection', savedConn);

    // 3) Connect SSE stream and verify ready + change events
    const sseController = new AbortController();
    const sseRes = await fetch(`${baseUrl}/events`, { signal: sseController.signal });
    assert.equal(sseRes.status, 200);
    const reader = sseRes.body!.getReader();
    const decoder = new TextDecoder();
    let sseBuffer = '';
    const firstChunk = await reader.read();
    sseBuffer += decoder.decode(firstChunk.value);
    assert.match(sseBuffer, /event: ready/);

    emit('schedule/changed');
    const scheduleEvent = decoder.decode((await reader.read()).value);
    assert.match(scheduleEvent, /event: change/);
    assert.match(scheduleEvent, /"reason":"schedule-changed"/);

    // 4) Settings + Catalog + Tasks lifecycle over HTTP
    const catRes = await fetch(`${baseUrl}/catalog`);
    const catalog = (await catRes.json()) as {
      workspaces: unknown[];
      skills: Array<{ name: string; source?: string }>;
      models: { groups: unknown[] };
    };
    assert.equal(catalog.workspaces.length, 1);
    assert.equal(catalog.skills.length, 3);
    assert.equal(catalog.skills[0]!.name, 'autopilot-memory');
    assert.equal(catalog.skills[0]!.source, 'bundled:dsh-autopilot');
    assert.equal(catalog.models.groups.length, 1);

    const setRes = await fetch(`${baseUrl}/settings`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workerDefaultModel: { provider: 'deepseek-official', model: 'deepseek-flash' },
        enabledSkills: ['git-review'],
      }),
    });
    assert.equal(setRes.status, 200);

    const createTaskRes = await fetch(`${baseUrl}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'HTTP 创建排期任务', startMode: 'later', priority: 1 }),
    });
    assert.equal(createTaskRes.status, 201);
    const createdBody = (await createTaskRes.json()) as { task: { id: string; column: string } };
    assert.equal(createdBody.task.column, 'later');

    // Verify SSE broadcast delivered change event
    const changeChunk = await reader.read();
    sseBuffer += decoder.decode(changeChunk.value);
    assert.match(sseBuffer, /event: change/);
    sseController.abort();

    // Complete -> Reopen
    const completeRes = await fetch(`${baseUrl}/tasks/${createdBody.task.id}/complete`, { method: 'POST' });
    assert.equal(((await completeRes.json()) as { task: { column: string } }).task.column, 'done');

    const reopenRes = await fetch(`${baseUrl}/tasks/${createdBody.task.id}/reopen`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(((await reopenRes.json()) as { task: { column: string } }).task.column, 'needs_you');

    // 5) Memory Hub HTTP lifecycle: propose candidate -> promote -> demote back
    const candRes = await fetch(`${baseUrl}/memory/candidates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: '测试候选记忆', suggestedLayer: 'master' }),
    });
    assert.equal(candRes.status, 201);
    const candBody = (await candRes.json()) as { candidate: { id: string } };

    const promRes = await fetch(`${baseUrl}/memory/candidates/${candBody.candidate.id}/promote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ layer: 'master' }),
    });
    assert.equal(promRes.status, 200);
    const promBody = (await promRes.json()) as { item: { id: string } };

    const demoteRes = await fetch(`${baseUrl}/memory/formal/${promBody.item.id}/demote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ layer: 'master' }),
    });
    assert.equal(demoteRes.status, 200);
    const snapRes = await fetch(`${baseUrl}/memory`);
    const memSnap = (await snapRes.json()) as { candidates: unknown[]; formal: { master: unknown[] } };
    assert.equal(memSnap.candidates.length, 1);
    assert.equal(memSnap.formal.master.length, 0);

    // 6) Native schedule proxy
    const schedCreateRes = await fetch(`${baseUrl}/schedules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '晨报',
        prompt: '总结待办',
        timing: { kind: 'every', every_seconds: 3600 },
        target: { kind: 'master' },
      }),
    });
    assert.equal(schedCreateRes.status, 201);
    const schedListRes = await fetch(`${baseUrl}/schedules`);
    const schedList = (await schedListRes.json()) as { available: boolean; items: Array<{ isMasterTarget: boolean }> };
    assert.equal(schedList.available, true);
    assert.equal(schedList.items[0]!.isMasterTarget, true);

    // 7) Persisted-but-unloaded Master skips resolveAgent/ensureMaster when creating schedules
    const dir2 = mkdtempSync(join(tmpdir(), 'dsh-autopilot-sched-persisted-'));
    try {
      const persistedCtx = createFakeDshContext({ scheduleService });
      let resolveCalls = 0;
      const origResolve = persistedCtx.ctx.sessionController.resolveAgent;
      (persistedCtx.ctx.sessionController as { resolveAgent: typeof origResolve }).resolveAgent = async (sid) => {
        resolveCalls += 1;
        return origResolve(sid);
      };
      (persistedCtx.ctx as { sessionPersistence?: { stat: (sid: string) => Promise<unknown> } }).sessionPersistence = {
        stat: async (sid) => (sid === 'autopilot-master' ? { header: { id: sid } } : undefined),
      };
      const persistedApp = createAutopilot(persistedCtx.ctx, { stateDir: dir2 });
      const srv2 = createServer((req, res) => {
        void persistedApp.bridge.handleHttp(req, res);
      });
      await new Promise<void>((resolve) => srv2.listen(0, '127.0.0.1', resolve));
      const port2 = (srv2.address() as { port: number }).port;
      try {
        const res2 = await fetch(`http://127.0.0.1:${port2}/api/autopilot/schedules`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: '免唤醒定时',
            prompt: 'check',
            timing: { kind: 'every', every_seconds: 120 },
            target: { kind: 'master' },
          }),
        });
        assert.equal(res2.status, 201);
        assert.equal(resolveCalls, 0);
      } finally {
        persistedApp.dispose();
        srv2.close();
        srv2.closeAllConnections?.();
      }
    } finally {
      rmSync(dir2, { recursive: true, force: true });
    }
  } finally {
    app.dispose();
    server.close();
    server.closeAllConnections?.();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 1 KV-Safe Master context: freezes systemPrompt between compactions, keeps Layer 1 static, delivers updates via tail sync, and exposes workspace Focus Slot tool', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-ctx-'));
  try {
    const { ctx } = createFakeDshContext();
    const app = createAutopilot(ctx, {
      stateDir: dir,
      defaultCwd: '/tmp/proj-a',
      now: () => new Date('2026-12-03T18:30:00+08:00'),
    });

    const master = (await app.router.ensureMaster()) as FakeAgent;
    const renderPrompt = master.sections.get('dsh-autopilot')!;
    const beforePrompt = renderPrompt();
    assert.doesNotMatch(beforePrompt, /LIVE_UPDATED_MEMORY_FACT/);
    // Phase 1: systemPrompt is Layer 1 only (strictly free of dynamic timestamps or live dashboard paths)
    assert.doesNotMatch(beforePrompt, /2026-12-03/);

    // Add formal memory & candidate AFTER decorate()
    app.memory.addFormal({ layer: 'master', content: 'LIVE_UPDATED_MEMORY_FACT' });
    app.memory.proposeCandidate({ content: '待审核偏好', source: 'test', suggestedLayer: 'all-projects' });

    const compiled = app.router.compileMasterContext(['[DUE: 测试触发信号]']);
    assert.match(compiled.staticPrefix, /LIVE_UPDATED_MEMORY_FACT/);
    assert.doesNotMatch(compiled.staticPrefix, /2026-12-03/, 'Layer 1 staticPrefix must not contain timestamps');
    assert.doesNotMatch(compiled.staticPrefix, /待审核偏好/, 'Layer 1 staticPrefix must not contain dynamic counts');
    assert.match(compiled.dynamicDashboard, /2026-12-03/);
    assert.match(compiled.dynamicDashboard, /记忆候选区待审：1 条/);
    assert.match(compiled.dynamicDashboard, /测试触发信号/);
    assert.match(compiled.dynamicDashboard, /\/tmp\/proj-a/);

    // Between compactions, systemPrompt stays byte-identical (0% prefix churn)
    const afterPrompt = renderPrompt();
    assert.equal(afterPrompt, beforePrompt);

    // Tail sync tool delivers the live memory edit + dashboard immediately without touching systemPrompt
    const syncTool = master.tools.get('autopilot_context_sync')!;
    const syncOut = (await syncTool.execute({}, {})) as { mode: string; context?: string };
    assert.equal(syncOut.mode, 'full');
    assert.match(syncOut.context ?? '', /LIVE_UPDATED_MEMORY_FACT/);
    assert.match(syncOut.context ?? '', /\/tmp\/proj-a/);
    assert.match(syncOut.context ?? '', /记忆候选区待审：1 条/);

    // After a compaction event, systemPrompt re-freezes cleanly with the latest memory
    master.events.push({ type: 'session/compacted', seq: 1, time: Date.now() });
    const postCompactPrompt = renderPrompt();
    assert.match(postCompactPrompt, /LIVE_UPDATED_MEMORY_FACT/);

    // Focus Slot tool autopilot_workspace_list returns workspaces and their open tasks.
    await app.router.createTask({
      title: '分诊粗略想法',
      prompt: '以后再补充细节',
      cwd: '/tmp/proj-a',
      startMode: 'triage',
    });
    const wsTool = master.tools.get('autopilot_workspace_list')!;
    const wsOut = (await wsTool.execute({}, {})) as {
      workspaces: Array<{ path: string; tasks: Array<{ title: string; column: string }> }>;
    };
    assert.equal(wsOut.workspaces.length, 1);
    assert.equal(wsOut.workspaces[0]!.path, '/tmp/proj-a');
    assert.equal(wsOut.workspaces[0]!.tasks[0]!.title, '分诊粗略想法');
    assert.equal(wsOut.workspaces[0]!.tasks[0]!.column, 'triage');

    app.dispose();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('triage column and task-bound recurring schedule lifecycle over HTTP', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-triage-'));
  const schedules: NativeSchedule[] = [];
  let createError = '';
  let nativeCreateCalls = 0;
  let deleteConflict = false;
  const scheduleService: DshScheduleService = {
    catalog: async () => schedules,
    remoteCreate: async (req) => {
      nativeCreateCalls += 1;
      const target = req.target as ScheduleTarget;
      assert.equal(target.kind, 'session');
      assert.ok(agents.has(target.sessionId), 'host must see the session before remoteCreate');
      if (createError) throw new Error(createError);
      const entry: NativeSchedule = {
        id: `sched-bind-${schedules.length + 1}`, scheduledAt: '2026-12-04T09:00:00+08:00',
        status: 'active', kind: 'daily', time: '09:00:00', timeZone: 'Asia/Shanghai',
        title: String(req.title), prompt: String(req.prompt), target,
      };
      schedules.push(entry);
      return entry;
    },
    remoteEdit: async (request) => {
      if (deleteConflict) return { id: request.id, code: 'schedule_conflict' };
      assert.equal(request.action, 'delete');
      const index = schedules.findIndex((entry) => entry.id === request.id);
      assert.notEqual(index, -1);
      schedules.splice(index, 1);
      return { deleted: true, id: request.id };
    },
  };

  const { ctx, agents, services } = createFakeDshContext({ scheduleService });
  const app = createAutopilot(ctx, { stateDir: dir, now: () => new Date('2026-12-03T18:30:00+08:00') });
  const server = createServer((req, res) => {
    void app.bridge.handleHttp(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  const baseUrl = `http://127.0.0.1:${port}/api/autopilot`;

  try {
    // 1) Triage task does not spawn a worker session until woken
    const triageTask = await app.router.createTask({
      title: '构思新版记忆索引',
      prompt: '先记个想法',
      description: '需要展示 .md 文件树并支持在线编辑',
      startMode: 'triage',
    });
    assert.equal(triageTask.column, 'triage');
    assert.equal(agents.has(triageTask.sessionId), false);

    // 2) Recurring task bound to native dsh-schedule via POST /tasks
    const createRes = await fetch(`${baseUrl}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '每日巡检训练日志',
        prompt: '检查昨晚 GPU 训练曲线',
        schedule: {
          mode: 'recurring',
          summary: '每天 09:00',
          timing: { kind: 'daily', daily: { time: '09:00:00', time_zone: 'Asia/Shanghai' } },
        },
      }),
    });
    assert.equal(createRes.status, 201);
    const { task: recurTask } = (await createRes.json()) as {
      task: { id: string; column: string; schedule?: { scheduleId?: string; mode: string; nextRunAt?: string } };
    };
    assert.equal(recurTask.column, 'later');
    assert.equal(recurTask.schedule?.mode, 'recurring');
    assert.equal(recurTask.schedule?.scheduleId, 'sched-bind-1');
    assert.equal(recurTask.schedule?.nextRunAt, '2026-12-04T09:00:00+08:00');
    assert.equal(schedules.length, 1);

    const bound = schedules[0]!;
    const native = { ...bound, id: 'native-only', status: 'paused' as const };
    schedules.push(native, { ...native, id: 'ended', status: 'ended' });
    schedules[0] = {
      ...bound, kind: 'every', everySeconds: 180, scheduledAt: '2027-01-01T00:00:00Z', executionActive: true,
    };
    const snapshot = await (await fetch(`${baseUrl}/snapshot`)).json();
    assert.deepEqual(snapshot.nativeSchedules, [native]);
    const live = snapshot.tasks.find((row: { id: string }) => row.id === recurTask.id);
    assert.equal(live.column, 'running');
    assert.deepEqual(live.schedule, {
      mode: 'recurring', scheduleId: bound.id, summary: '每 3 分钟', nextRunAt: '2027-01-01T00:00:00Z',
      paused: false, executionActive: true,
    });
    schedules[0] = { ...bound, status: 'paused' };
    const paused = await (await fetch(`${baseUrl}/snapshot`)).json();
    const pausedTask = paused.tasks.find((row: { id: string }) => row.id === recurTask.id);
    assert.equal(pausedTask.schedule.paused, true);
    assert.equal(pausedTask.schedule.nextRunAt, undefined);
    schedules[0] = bound;

    // Simulate run completion -> needs_you, then normal complete returns recurring task to 'later'
    app.router.recordWorkerReport(recurTask.id, { status: 'done', summary: '今日训练正常' });
    assert.equal(app.router.getTaskView(recurTask.id)!.column, 'needs_you');

    const ackRes = await fetch(`${baseUrl}/tasks/${recurTask.id}/complete`, { method: 'POST' });
    const ackBody = (await ackRes.json()) as { task: { column: string; status: string } };
    assert.equal(ackBody.task.column, 'later');
    assert.equal(ackBody.task.status, 'paused');

    // Explicit forceArchive permanently moves recurring task to 'done'
    const archRes = await fetch(`${baseUrl}/tasks/${recurTask.id}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ forceArchive: true }),
    });
    const archBody = (await archRes.json()) as { task: { column: string } };
    assert.equal(archBody.task.column, 'done');

    // TaskDrawer GET /tasks/:id/tail returns clean session turns
    await app.router.wakeTask(triageTask.id, '请给出初步方案');
    const tailRes = await fetch(`${baseUrl}/tasks/${triageTask.id}/tail?limit=4`);
    assert.equal(tailRes.status, 200);
    const tailBody = (await tailRes.json()) as { turns: Array<{ role: string; text: string }> };
    assert.equal(tailBody.turns.length, 1);
    assert.match(tailBody.turns[0]!.text, /初步方案/);

    deleteConflict = true;
    assert.equal((await fetch(`${baseUrl}/tasks/${recurTask.id}`, { method: 'DELETE' })).status, 409);
    assert.ok(app.router.getTaskView(recurTask.id));
    deleteConflict = false;
    assert.equal((await fetch(`${baseUrl}/tasks/${recurTask.id}`, { method: 'DELETE' })).status, 200);
    assert.deepEqual(schedules.map((entry) => entry.id), ['native-only', 'ended']);

    const createScheduled = () => fetch(`${baseUrl}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '失败回滚', startMode: 'running', schedule: { timing: { kind: 'every', every_seconds: 90 } } }),
    });
    createError = 'host refused schedule';
    const failed = await createScheduled();
    assert.equal(failed.status, 500);
    assert.equal((await failed.json()).error, createError);
    assert.deepEqual(app.store.listTasks().map((task) => task.id), [triageTask.id]);
    assert.ok([...agents.values()].filter((agent) => agent.title === '失败回滚').every((agent) => agent.prompts.length === 0));
    const callsBeforeSessionError = nativeCreateCalls;
    const createSession = ctx.sessionController.create;
    ctx.sessionController.create = async () => { throw new Error('session persistence failed'); };
    const sessionFailure = await createScheduled();
    assert.equal(sessionFailure.status, 500);
    assert.equal((await sessionFailure.json()).error, 'session persistence failed');
    assert.equal(nativeCreateCalls, callsBeforeSessionError);
    assert.deepEqual(app.store.listTasks().map((task) => task.id), [triageTask.id]);
    ctx.sessionController.create = createSession;
    services.delete('schedule');
    const unavailable = await createScheduled();
    assert.equal(unavailable.status, 501);
    assert.deepEqual(app.store.listTasks().map((task) => task.id), [triageTask.id]);
  } finally {
    app.dispose();
    server.close();
    server.closeAllConnections?.();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('HeartbeatEngine gatekeeper: quietHours allows 0-token snooze, skips running workers, clears one-shot nextNudgeAt, supports wake_worker & HTTP nudge', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-gatekeeper-'));
  const { ctx, agents } = createFakeDshContext();
  let currentTime = new Date('2026-12-03T23:30:00');

  const app = createAutopilot(ctx, {
    stateDir: dir,
    now: () => currentTime,
    quietHours: { start: '23:00', end: '08:30' },
    defaultNudgeCooldownMinutes: 120,
  });

  const server = createServer((req, res) => {
    void app.bridge.handleHttp(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;

  try {
    // 1) 0-token snooze due at 23:15 MUST wake to needs_you even during quietHours (23:30)
    const quietSnooze = await app.router.createTask({
      title: '夜间静默浮回看板',
      prompt: '提醒我看一眼',
      startMode: 'later',
      nextNudgeAt: new Date('2026-12-03T23:15:00').toISOString(),
    });

    // 2) Auto-wake worker snooze due at 23:20 is held during quietHours, wakes at 09:00
    const autoWakeTask = await app.router.createTask({
      title: '到点自动拉起子会话',
      prompt: '重新检查构建结果',
      startMode: 'later',
      nextNudgeAt: new Date('2026-12-03T23:20:00').toISOString(),
      snoozeAction: 'wake_worker',
    });

    // 3) One-shot follow-up task + busy running worker task
    const oneShotTask = await app.router.createTask({
      title: '一次性跟进任务',
      prompt: '检查进度',
      nextNudgeAt: new Date('2026-12-03T22:00:00').toISOString(),
    });
    const busyTask = await app.router.createTask({
      title: '正在运行的忙碌任务',
      prompt: '跑长耗时实验',
      nextNudgeAt: new Date('2026-12-03T22:00:00').toISOString(),
    });
    agents.get(busyTask.sessionId)!.status = 'running';

    // Quiet hours tick (23:30)
    const quietResult = await app.heartbeat.tick();
    assert.equal(quietResult.skipped, 'quiet-hours');
    assert.deepEqual(quietResult.wokenSnoozedIds, [quietSnooze.id]);
    assert.equal(app.router.getTaskView(quietSnooze.id)!.column, 'needs_you');
    assert.equal(app.router.getTaskView(autoWakeTask.id)!.column, 'later');

    // Morning tick (09:00) via HTTP POST /api/autopilot/heartbeat/nudge
    currentTime = new Date('2026-12-04T09:00:00');
    const nudgeRes = await fetch(`http://127.0.0.1:${port}/api/autopilot/heartbeat/nudge`, { method: 'POST' });
    assert.equal(nudgeRes.status, 200);
    const { result: morningResult } = (await nudgeRes.json()) as {
      result: {
        nudgedTaskIds: string[];
        wokenWorkerIds: string[];
        skippedBusyIds: string[];
      };
    };
    assert.deepEqual(morningResult.wokenWorkerIds, [autoWakeTask.id]);
    assert.deepEqual(morningResult.nudgedTaskIds, [oneShotTask.id]);
    assert.deepEqual(morningResult.skippedBusyIds, [busyTask.id]);
    assert.equal(agents.get(autoWakeTask.sessionId)!.prompts.length, 1);

    // One-shot nextNudgeAt MUST be cleared so advancing 5 hours does NOT infinitely re-nudge it.
    assert.equal(app.store.getTask(oneShotTask.id)!.nextNudgeAt, undefined);
    currentTime = new Date('2026-12-04T14:00:00');
    agents.get(busyTask.sessionId)!.status = 'idle';
    const afternoonResult = await app.heartbeat.tick();
    assert.deepEqual(afternoonResult.nudgedTaskIds, [busyTask.id]);
  } finally {
    app.dispose();
    server.close();
    server.closeAllConnections?.();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 2 dual-track File-First memory: FileMemoCache external edits, long_term Git commits, board.md validation, JSONL event_id, and Magpie HTTP routes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-dualmem-'));
  const { ctx } = createFakeDshContext();
  const app = createAutopilot(ctx, {
    stateDir: dir,
    defaultCwd: '/tmp/proj-a',
    now: () => new Date('2026-12-03T19:55:00+08:00'),
  });

  const server = createServer((req, res) => {
    void app.bridge.handleHttp(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  const baseUrl = `http://127.0.0.1:${port}/api/autopilot`;

  try {
    const master = (await app.router.ensureMaster()) as FakeAgent;

    // 1) Seeded .md index contains long_term/global/* and runtime/orchestrator/dispatch_state.md
    const filesRes = await fetch(`${baseUrl}/memory/files`);
    assert.equal(filesRes.status, 200);
    const filesBody = (await filesRes.json()) as {
      files: Array<{ relPath: string; track: string }>;
      gitHistory: Array<{ hash: string; message: string }>;
    };
    const relPaths = filesBody.files.map((f) => f.relPath);
    assert.ok(relPaths.includes('long_term/global/persona.md'));
    assert.ok(relPaths.includes('long_term/global/user_profile.md'));
    assert.ok(relPaths.includes('long_term/global/proactive_policy.md'));
    assert.ok(relPaths.includes('runtime/orchestrator/dispatch_state.md'));
    assert.ok(filesBody.gitHistory.length >= 1, 'long_term/ should have initial git commit');

    // 2) External manual edit to user_profile.md is immediately detected by FileMemoCache (zero stale snapshot)
    const profileAbs = join(dir, 'long_term', 'global', 'user_profile.md');
    const prevContent = readFileSync(profileAbs, 'utf8');
    writeFileSync(profileAbs, `${prevContent}\n- EXTERNAL_EDITOR_RULE_42\n`, 'utf8');
    const refreshedPrompt = master.sections.get('dsh-autopilot')!();
    assert.match(refreshedPrompt, /EXTERNAL_EDITOR_RULE_42/);

    // 3) PUT /memory/file saves & auto-commits long_term file; rejects path traversal
    const badPathRes = await fetch(`${baseUrl}/memory/file`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: '../escape.md', content: 'nope' }),
    });
    assert.equal(badPathRes.status, 400);

    const saveRes = await fetch(`${baseUrl}/memory/file`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        path: 'long_term/workspaces/dev_agent/rules.md',
        content: '# dev_agent 规范\n\n- 使用 Node 24 原生 TS 运行单测。\n',
      }),
    });
    assert.equal(saveRes.status, 200);
    const saved = (await saveRes.json()) as { committed?: boolean; commitHash?: string };
    assert.equal(saved.committed, true);
    assert.ok(saved.commitHash);

    const duplicateCreate = await fetch(`${baseUrl}/memory/file`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'If-None-Match': '*' },
      body: JSON.stringify({ path: 'long_term/workspaces/dev_agent/rules.md', content: 'must not overwrite' }),
    });
    assert.equal(duplicateCreate.status, 412);
    assert.match(await duplicateCreate.text(), /already exists/);
    assert.match(readFileSync(join(dir, 'long_term/workspaces/dev_agent/rules.md'), 'utf8'), /使用 Node 24/);

    // 4) board.md YAML schema validation + monotonic event_id in sessions/*.jsonl
    assert.throws(
      () => app.memory.writeMarkdownFile('runtime/workspaces/dev_agent/board.md', '# missing yaml\n'),
      /workspace_id/,
    );
    app.memory.dual.writeWorkspaceBoard(
      'dev_agent',
      { workspaceId: 'dev_agent', status: 'active', priority: 'high', waitingOn: 'sub_session', activeSessions: ['s1'] },
      '## 当前状态\n推进 Phase 2。',
    );
    const turn1 = app.memory.dual.appendSessionTurn('dev_agent', 'sess_01', { role: 'user', text: 'hello' });
    const turn2 = app.memory.dual.appendSessionTurn('dev_agent', 'sess_01', { role: 'assistant', text: 'world' });
    assert.equal(turn1.eventId, 1);
    assert.equal(turn2.eventId, 2);
    const jsonlLines = readFileSync(turn1.filePath, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { event_id: number; turn_complete: boolean });
    assert.equal(jsonlLines[0]!.turn_complete, true);
    assert.equal(jsonlLines[1]!.event_id, 2);

    // 5) Proposal card lifecycle: create -> Edit & Route approve -> git commit -> archive -> search -> tidy
    const propRes = await fetch(`${baseUrl}/memory/proposals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceSession: 'runtime/workspaces/dev_agent/sessions/sess_01.jsonl (turn 1-2)',
        suggestedTarget: 'long_term/workspaces/dev_agent/knowledge/caching.md',
        suggestedSection: '## 缓存策略',
        action: 'append',
        content: 'KV_CACHE_COLD_PATH_RULE: 低频巡检不开付费写入型缓存。',
        evidence: '用户在第 2 轮明确确认。',
      }),
    });
    assert.equal(propRes.status, 201);
    const { card } = (await propRes.json()) as { card: { candidateId: string } };

    const approveRes = await fetch(`${baseUrl}/memory/proposals/${card.candidateId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(approveRes.status, 200);
    const approved = (await approveRes.json()) as { target: string; committed?: boolean; commitHash?: string };
    assert.equal(approved.target, 'long_term/workspaces/dev_agent/knowledge/caching.md');
    assert.equal(approved.committed, true);
    assert.ok(approved.commitHash);
    assert.equal(app.memory.listProposals('pending').length, 0);
    assert.equal(app.memory.listProposals('archived').length, 1);

    // Search finds newly approved .md content
    const searchRes = await fetch(`${baseUrl}/memory/search?q=${encodeURIComponent('KV_CACHE_COLD_PATH_RULE')}`);
    const searchBody = (await searchRes.json()) as { hits: Array<{ relPath: string; track: string; snippet: string }> };
    assert.ok(searchBody.hits.some((h) => h.relPath === 'long_term/workspaces/dev_agent/knowledge/caching.md' && h.track === 'long_term' && h.snippet.includes('KV_CACHE_COLD_PATH_RULE')));

    // Tidy deduplicates duplicate pending proposals
    app.memory.createProposal({ sourceSession: 's1', suggestedTarget: 'long_term/global/user_profile.md', content: 'DUP_RULE' });
    app.memory.createProposal({ sourceSession: 's2', suggestedTarget: 'long_term/global/user_profile.md', content: 'dup_rule' });
    const tidyRes = await fetch(`${baseUrl}/memory/tidy`, { method: 'POST' });
    const tidyBody = (await tidyRes.json()) as { result: { deduplicatedCandidates: number; scannedFiles: number } };
    assert.equal(tidyBody.result.deduplicatedCandidates, 1);
    assert.ok(tidyBody.result.scannedFiles >= 5);
  } finally {
    app.dispose();
    server.close();
    server.closeAllConnections?.();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 0 KV telemetry: tracks prompt eval cadence, mutation attribution, multi-provider cache usage, and /telemetry HTTP route', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-p0-'));
  let nowMs = Date.parse('2026-12-04T01:00:00.000Z');
  const { ctx, agents, emit } = createFakeDshContext();
  const app = createAutopilot(ctx, {
    stateDir: dir,
    defaultCwd: '/workspace/demo',
    heartbeatMinutes: 60,
    now: () => new Date(nowMs),
  });

  const server = createServer((req, res) => {
    void app.bridge.handleHttp(req, res);
  });

  try {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as { port: number }).port;
    const baseUrl = `http://127.0.0.1:${port}/api/autopilot`;

    await app.router.ensureMaster();
    const master = agents.get('autopilot-master')!;
    const renderPrompt = master.sections.get('dsh-autopilot')!;
    assert.ok(renderPrompt);

    // Run 1: three prompt evaluations within one running turn; clock advance & file edit must NOT mutate frozen systemPrompt
    master.status = 'running';
    emit('agent/status', { agent: master, status: 'running' });
    renderPrompt();
    nowMs += 500;
    renderPrompt();

    // Edit long_term/global/user_profile.md -> still 0 mutations before compaction
    app.memory.writeMarkdownFile('long_term/global/user_profile.md', '# Profile\n\n- 偏好中文直接回复\n');
    nowMs += 1_000;
    renderPrompt();

    // Inject multi-provider usage events + a compaction event + a non-cache usage event
    master.events.push(
      {
        type: 'assistant/message',
        seq: 1,
        time: nowMs,
        data: {
          turn: 1,
          step: 1,
          message: {
            id: 'm-deepseek',
            role: 'assistant',
            content: [{ type: 'text', text: '收到。' }],
            source: { kind: 'model', provider: 'deepseek', model: 'deepseek-chat' },
            usage: {
              prompt_tokens: 10000,
              completion_tokens: 120,
              prompt_cache_hit_tokens: 8000,
              prompt_cache_miss_tokens: 2000,
            },
          },
        },
      },
      {
        type: 'assistant/message',
        seq: 2,
        time: nowMs + 200,
        data: {
          turn: 1,
          step: 2,
          message: {
            id: 'm-openai',
            role: 'assistant',
            content: [{ type: 'text', text: '继续处理。' }],
            source: { kind: 'model', provider: 'openai', model: 'gpt-5' },
            usage: {
              prompt_tokens: 5000,
              completion_tokens: 80,
              prompt_tokens_details: { cached_tokens: 4000 },
            },
          },
        },
      },
      {
        type: 'assistant/message',
        seq: 3,
        time: nowMs + 400,
        data: {
          turn: 2,
          step: 1,
          message: {
            id: 'm-anthropic',
            role: 'assistant',
            content: [{ type: 'text', text: '完成。' }],
            source: { kind: 'model', provider: 'anthropic', model: 'claude' },
            usage: {
              input_tokens: 500,
              cache_read_input_tokens: 4000,
              cache_creation_input_tokens: 500,
              output_tokens: 100,
            },
          },
        },
      },
      {
        // Usage without any cache fields must NOT artificially deflate cacheHitRate
        type: 'assistant/message',
        seq: 4,
        time: nowMs + 600,
        data: {
          turn: 2,
          step: 2,
          message: {
            id: 'm-nocache',
            role: 'assistant',
            content: [{ type: 'text', text: '补充。' }],
            usage: { prompt_tokens: 1000, completion_tokens: 50 },
          },
        },
      },
      {
        // Nested DSH-style cacheRead on data.usage
        type: 'assistant/message',
        seq: 5,
        time: nowMs + 700,
        data: {
          turn: 2,
          step: 3,
          usage: { input: 2000, output: 40, cache: { read: 1600, write: 0 } },
          message: {
            id: 'm-nested',
            role: 'assistant',
            content: [{ type: 'text', text: '已确认。' }],
          },
        },
      },
      {
        type: 'session/compacted',
        seq: 6,
        time: nowMs + 800,
      },
    );

    // Post-compaction eval cleanly absorbs the edited user_profile.md (exactly 1 static mutation)
    renderPrompt();

    master.status = 'idle';
    emit('agent/status', { agent: master, status: 'idle' });
    await new Promise((r) => setTimeout(r, 25));

    const telRes = await fetch(`${baseUrl}/telemetry`);
    assert.equal(telRes.status, 200);
    const tel = (await telRes.json()) as {
      summary: {
        promptEvals: number;
        promptMutations: number;
        staticMutations: number;
        dynamicMutations: number;
        runsObserved: number;
        maxEvalsPerRun: number;
        usageSamples: number;
        totalCacheHitTokens: number;
        totalCacheMissTokens: number;
        totalInputTokens: number;
        cacheHitRate?: number;
      };
      observedEventTypes: string[];
      observedAssistantMessageKeys: string[];
      observedUsageKeys: string[];
      compactionEventsObserved: number;
    };

    assert.equal(tel.summary.promptEvals, 4);
    assert.equal(tel.summary.promptMutations, 1);
    assert.equal(tel.summary.staticMutations, 1);
    assert.equal(tel.summary.dynamicMutations, 0);
    assert.equal(tel.summary.runsObserved, 1);
    assert.equal(tel.summary.maxEvalsPerRun, 4);
    assert.equal(tel.summary.usageSamples, 4);
    // Hit = 8000 + 4000 + 4000 + 1600 = 17600; Miss = 2000 + 1000 + 1000 + 400 = 4400 -> 80%
    assert.equal(tel.summary.totalCacheHitTokens, 17600);
    assert.equal(tel.summary.totalCacheMissTokens, 4400);
    assert.equal(tel.summary.totalInputTokens, 23000);
    assert.equal(tel.summary.cacheHitRate, 0.8);
    assert.equal(tel.compactionEventsObserved, 1);
    assert.ok(tel.observedEventTypes.includes('assistant/message'));
    assert.ok(tel.observedEventTypes.includes('session/compacted'));
    assert.ok(tel.observedAssistantMessageKeys.includes('usage'));
    assert.ok(tel.observedUsageKeys.includes('cache.read'));

    // Snapshot also exposes compact telemetry summary
    const snapRes = await fetch(`${baseUrl}/snapshot`);
    const snap = (await snapRes.json()) as { telemetry?: { cacheHitRate?: number; maxEvalsPerRun: number } };
    assert.equal(snap.telemetry?.cacheHitRate, 0.8);
    assert.equal(snap.telemetry?.maxEvalsPerRun, 4);

    // Telemetry persisted to runtime/orchestrator/kv_telemetry.json on idle
    const persisted = JSON.parse(
      readFileSync(join(dir, 'runtime', 'orchestrator', 'kv_telemetry.json'), 'utf8'),
    ) as { summary: { promptEvals: number } };
    assert.equal(persisted.summary.promptEvals, 4);
  } finally {
    app.dispose();
    server.close();
    server.closeAllConnections?.();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 1 KV-Safe tail sync: dual-threshold (turns & time) Full Snapshot, Hash Delta, 0-byte skip, dispatch_state & board.md', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-p1-'));
  let nowMs = Date.parse('2026-12-04T02:00:00.000Z');
  const { ctx, agents } = createFakeDshContext();
  const app = createAutopilot(ctx, {
    stateDir: dir,
    defaultCwd: '/tmp/proj-a',
    heartbeatMinutes: 60,
    triageEnabled: false,
    contextSync: {
      fullSnapshotEveryTurns: 3,
      fullSnapshotMaxAgeMinutes: 60,
    },
    now: () => new Date(nowMs),
  });

  try {
    await app.router.ensureMaster();
    const master = agents.get('autopilot-master')!;
    const renderPrompt = master.sections.get('dsh-autopilot')!;

    // Seed dispatch_state.md and an active workspace board.md
    app.memory.writeMarkdownFile(
      'runtime/orchestrator/dispatch_state.md',
      '# Dispatch\n\n- 正在协调 alpha 项目的 KV 重构。',
    );
    const wsKey = (await import('../src/store.ts')).projectKeyForCwd('/tmp/proj-a');
    app.memory.dual.writeWorkspaceBoard(
      wsKey,
      { workspaceId: 'proj-a', status: 'active', priority: 'high', waitingOn: 'sub_session', activeSessions: ['s1'] },
      '## 当前状态\nKV 冻结改造中\n\n## 下一步\n跑完单测',
    );

    // Create one active triage task + one far-future paused task (should be folded)
    await app.router.createTask({
      title: '活跃分诊任务',
      prompt: '检查详情',
      cwd: '/tmp/proj-a',
      startMode: 'triage',
    });
    await app.router.createTask({
      title: '远期挂起任务',
      prompt: '下个月再做',
      cwd: '/tmp/proj-a',
      startMode: 'later',
      nextNudgeAt: '2026-12-20T09:00:00.000Z',
    });

    const frozen1 = renderPrompt();
    const prompt = ctx.sessionController.prompt;
    ctx.sessionController.prompt = async () => { throw new Error('send failed'); };
    await assert.rejects(app.router.sendToMaster('首次发送失败'), /send failed/);
    ctx.sessionController.prompt = prompt;

    // Turn 1: initial sendToMaster injects Full Snapshot including dispatch_state, board.md, and folded later count
    await app.router.sendToMaster('第一轮提问');
    assert.equal(master.prompts.length, 1);
    assert.match(master.prompts[0]!.text, /\[Autopilot Context · Full Snapshot \(initial\)/);
    assert.match(master.prompts[0]!.text, /正在协调 alpha 项目的 KV 重构/);
    assert.match(master.prompts[0]!.text, /KV 冻结改造中/);
    assert.match(master.prompts[0]!.text, /活跃分诊任务/);
    assert.match(master.prompts[0]!.text, /另有 1 项远期排期\/挂起任务/);
    assert.doesNotMatch(master.prompts[0]!.text, /远期挂起任务/);

    // Turn 2: no changes -> 0-byte skip! Exact user text delivered untouched
    nowMs += 60_000;
    await app.router.sendToMaster('第二轮无变化追问');
    assert.equal(master.prompts[1]!.text, '第二轮无变化追问');

    // Mid-session memory edit + new task: systemPrompt stays frozen, next message receives compact Delta
    app.memory.writeMarkdownFile('long_term/global/user_profile.md', '# Profile\n\n- MID_SESSION_PREF_EDIT');
    await app.router.createTask({
      title: '新增高优任务',
      prompt: '立刻处理',
      cwd: '/tmp/proj-a',
      startMode: 'triage',
    });
    assert.equal(renderPrompt(), frozen1, 'systemPrompt must stay byte-identical between compactions');

    nowMs += 60_000;
    await app.router.sendToMaster('第三轮带增量变更');
    assert.match(master.prompts[2]!.text, /\[Autopilot Context · Delta @/);
    assert.match(master.prompts[2]!.text, /MID_SESSION_PREF_EDIT/);
    assert.match(master.prompts[2]!.text, /\[新增\].*新增高优任务/);

    // System inbox wakeup does NOT consume real user turn count (turnsSinceFull is currently 2; threshold is 3)
    app.inbox.enqueue({ dedupeKey: 'sys-1', kind: 'external', title: '外部事件', body: '仅测试' });
    await app.router.drainInbox();
    // No dashboard changes since Turn 3 -> inbox body is not wrapped in Full Snapshot
    assert.doesNotMatch(master.prompts[3]!.text, /Full Snapshot/);

    // Turn 4 (3rd real user turn since Turn 1 full snapshot) -> hits turn-threshold Full Snapshot!
    nowMs += 60_000;
    await app.router.sendToMaster('第四轮命中轮数阈值');
    assert.match(master.prompts[4]!.text, /\[Autopilot Context · Full Snapshot \(turn-threshold\)/);
    assert.match(master.prompts[4]!.text, /MID_SESSION_PREF_EDIT/);

    // Time threshold: advance 65 minutes (> 60m) -> hits time-threshold Full Snapshot!
    nowMs += 65 * 60_000;
    await app.router.sendToMaster('超时后唤醒');
    assert.match(master.prompts[5]!.text, /\[Autopilot Context · Full Snapshot \(time-threshold\)/);

    // Compaction event -> systemPrompt re-freezes with MID_SESSION_PREF_EDIT, and autopilot_context_sync resets to full
    master.events.push({ type: 'session/compacted', seq: 10, time: nowMs });
    const frozenAfterCompact = renderPrompt();
    assert.notEqual(frozenAfterCompact, frozen1);
    assert.match(frozenAfterCompact, /MID_SESSION_PREF_EDIT/);

    const syncTool = master.tools.get('autopilot_context_sync')!;
    const syncAfterCompact = (await syncTool.execute({}, {})) as { mode: string; reason: string; combinedHash: string };
    assert.equal(syncAfterCompact.mode, 'full');
    assert.equal(syncAfterCompact.reason, 'compaction-reset');

    // Immediate follow-up sync with matching sinceHash & no changes -> unchanged (0 extra context)
    const syncUnchanged = (await syncTool.execute({ sinceHash: syncAfterCompact.combinedHash }, {})) as {
      mode: string;
      unchanged: boolean;
      context?: string;
    };
    assert.equal(syncUnchanged.mode, 'unchanged');
    assert.equal(syncUnchanged.unchanged, true);
    assert.equal(syncUnchanged.context, undefined);

    // Failed delta delivery leaves lastDelivered untouched, so retry sends exact Delta (no dropped change, no wasted full snapshot)
    app.memory.writeMarkdownFile('long_term/global/user_profile.md', 'RETRY_DELTA');
    ctx.sessionController.prompt = async () => ({ error: { code: 'session/busy' } });
    await assert.rejects(app.router.sendToMaster('增量发送失败'), /session\/busy/);
    ctx.sessionController.prompt = prompt;
    await app.router.sendToMaster('重试');
    assert.match(master.prompts.at(-1)!.text, /\[Autopilot Context · Delta @/);
    assert.match(master.prompts.at(-1)!.text, /RETRY_DELTA/);

    // Concurrent sendToMaster calls serialize: if call 1 fails, call 2 still receives the unsent Delta instead of skipping it
    app.memory.writeMarkdownFile('long_term/global/user_profile.md', 'CONCURRENT_DELTA');
    let attempt = 0;
    ctx.sessionController.prompt = async (req, signal) => {
      attempt += 1;
      if (attempt === 1) {
        await new Promise((r) => setTimeout(r, 15));
        throw new Error('first send failed');
      }
      return prompt!(req, signal);
    };
    const [r1, r2] = await Promise.allSettled([
      app.router.sendToMaster('并发第一条失败'),
      app.router.sendToMaster('并发第二条接管增量'),
    ]);
    ctx.sessionController.prompt = prompt;
    assert.equal(r1.status, 'rejected');
    assert.equal(r2.status, 'fulfilled');
    assert.match(master.prompts.at(-1)!.text, /CONCURRENT_DELTA/);
    assert.match(master.prompts.at(-1)!.text, /并发第二条接管增量/);
  } finally {
    app.dispose();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 2 Ephemeral Triage: intercepts NO_ACTION with 0 Master history pollution, escalates concise verdicts, uses cheap triageModel, and falls back on error', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-p2-triage-'));
  let nowMs = Date.parse('2026-12-04T03:00:00.000Z');
  const distilledSessions: string[] = [];
  const { ctx, agents, deletedSessionIds, unpinnedSessionIds, modelSelections, emit } = createFakeDshContext();

  const app = createAutopilot(ctx, {
    stateDir: dir,
    defaultCwd: '/tmp/proj-a',
    heartbeatMinutes: 60,
    triageModel: { provider: 'deepseek-official', model: 'deepseek-flash' },
    memoryDistiller: {
      enabled: true,
      distill: async ({ taskTitle }) => {
        distilledSessions.push(taskTitle);
        return { profileAdditions: [], notes: [] };
      },
    },
    now: () => new Date(nowMs),
  });

  try {
    await app.router.ensureMaster();
    const master = agents.get('autopilot-master')!;
    assert.equal(master.prompts.length, 0);

    // 1) NO_ACTION via autopilot_triage_verdict tool -> 0 messages sent to Master, session cleaned up, no distillation
    app.inbox.enqueue({
      dedupeKey: 'noise-1',
      kind: 'external',
      title: '例行构建日志',
      body: '一切正常，无异常。',
    });
    const drained1 = await app.router.drainInbox();
    assert.equal(drained1, 1);
    assert.equal(app.inbox.pending().length, 1);
    assert.equal(await app.router.drainInbox(), 0);
    assert.equal(master.prompts.length, 0, 'Master must NOT be woken before triage verdict');

    const triage1 = [...agents.values()].find((a) => a.id.startsWith('autopilot-triage-'))!;
    assert.ok(triage1, 'ephemeral triage session should be created');
    assert.ok(unpinnedSessionIds.includes(triage1.id));
    assert.equal(triage1.selectedModel?.model, 'deepseek-flash');
    assert.ok(modelSelections.some((m) => m.sessionId === triage1.id && m.model === 'deepseek-flash'));

    // Triage has strictly read-only tools + autopilot_triage_verdict (zero write/dispatch/notify tools)
    assert.equal(triage1.tools.has('autopilot_triage_verdict'), true);
    assert.equal(triage1.tools.has('autopilot_task_list'), true);
    assert.equal(triage1.tools.has('autopilot_workspace_list'), true);
    assert.equal(triage1.tools.has('autopilot_task_read'), true);
    assert.equal(triage1.tools.has('autopilot_memory_find'), true);
    assert.equal(triage1.tools.has('autopilot_runtime_write'), false);
    assert.equal(triage1.tools.has('autopilot_task_create'), false);
    assert.equal(triage1.tools.has('autopilot_task_send'), false);
    assert.equal(triage1.tools.has('autopilot_notify_user'), false);
    assert.equal(triage1.tools.has('autopilot_memory_propose'), false);

    // Triage system prompt stays frozen across multiple steps inside the triage run
    const triagePromptFn = triage1.sections.get('dsh-autopilot')!;
    const tp1 = triagePromptFn();
    nowMs += 2_000;
    assert.equal(triagePromptFn(), tp1);
    assert.match(tp1, /一次性后台巡检分诊器/);

    await triage1.tools.get('autopilot_triage_verdict')!.execute({ verdict: 'NO_ACTION' }, {});
    emit('agent/status', { agent: triage1, status: 'idle' });
    await new Promise((r) => setTimeout(r, 25));

    assert.equal(master.prompts.length, 0, 'NO_ACTION must produce 0 messages in Master history');
    assert.equal(app.inbox.pending().length, 0);
    assert.ok(deletedSessionIds.includes(triage1.id), 'ephemeral triage session should be cleaned up on idle');
    assert.equal(distilledSessions.length, 0, 'triage sessions must never be distilled into memory');

    // 2) NO_ACTION via plain-text fallback (cheap model replies "NO_ACTION" without calling tool)
    app.inbox.enqueue({
      dedupeKey: 'noise-2',
      kind: 'followup',
      title: '无新进展跟进',
      body: '暂无变化',
    });
    await app.router.drainInbox();
    const triage2 = [...agents.values()].find((a) => a.id.startsWith('autopilot-triage-'))!;
    triage2.events.push({
      type: 'assistant/message',
      seq: 1,
      time: nowMs,
      data: { message: { role: 'assistant', content: [{ type: 'text', text: '`NO_ACTION`' }] } },
    });
    emit('agent/status', { agent: triage2, status: 'idle' });
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(master.prompts.length, 0);
    assert.ok(deletedSessionIds.includes(triage2.id));

    // 3) ESCALATE via autopilot_triage_verdict -> forwards ONE concise escalation to Master
    app.inbox.enqueue({
      dedupeKey: 'urgent-1',
      kind: 'external',
      title: '生产集群 OOM 告警',
      body: 'worker-node-3 内存占用 98%，训练进程已退出。',
    });
    await app.router.drainInbox();
    const triage3 = [...agents.values()].find((a) => a.id.startsWith('autopilot-triage-'))!;
    await triage3.tools.get('autopilot_triage_verdict')!.execute(
      {
        verdict: 'ESCALATE',
        summary: 'worker-node-3 OOM 导致训练中断，需重新调度到空闲节点并提醒用户。',
        suggestedAction: '派发子任务检查 checkpoint 并重启训练',
        urgent: true,
      },
      {},
    );
    emit('agent/status', { agent: triage3, status: 'idle' });
    await new Promise((r) => setTimeout(r, 25));

    assert.equal(master.prompts.length, 1);
    assert.match(master.prompts[0]!.text, /\[Autopilot Triage 升级 · 紧急/);
    assert.match(master.prompts[0]!.text, /worker-node-3 OOM/);
    assert.match(master.prompts[0]!.text, /派发子任务检查 checkpoint/);
    assert.ok(deletedSessionIds.includes(triage3.id));

    // 4) Error safety fallback -> failed triage session still delivers concise fallback so events are never dropped
    app.inbox.enqueue({
      dedupeKey: 'err-case',
      kind: 'external',
      title: '导师紧急改期',
      body: '会议提前到今天下午 2 点',
    });
    await app.router.drainInbox();
    const triage4 = [...agents.values()].find((a) => a.id.startsWith('autopilot-triage-'))!;
    emit('agent/error', { agent: triage4, error: new Error('triage model timeout') });
    emit('agent/status', { agent: triage4, status: 'idle' });
    await new Promise((r) => setTimeout(r, 25));

    assert.equal(master.prompts.length, 2);
    assert.match(master.prompts[1]!.text, /triage model timeout/);
    assert.match(master.prompts[1]!.text, /会议提前到今天下午 2 点/);
    assert.equal(app.inbox.pending().length, 0);
    assert.ok(deletedSessionIds.includes(triage4.id));

    // Telemetry accurately summarizes triage interception vs escalation vs error
    const summary = app.router.getMasterTelemetry().summary;
    assert.equal(summary.triageRuns, 4);
    assert.equal(summary.triageNoActionCount, 2);
    assert.equal(summary.triageEscalatedCount, 1);
    assert.equal(summary.triageErrors, 1);
  } finally {
    app.dispose();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('unfinished triage survives restart and failed Master delivery', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-retry-'));
  const { ctx, agents, emit } = createFakeDshContext();
  const config = { stateDir: dir, heartbeatMinutes: 60 };
  let app = createAutopilot(ctx, config);
  try {
    app.inbox.enqueue({ dedupeKey: 'meeting', kind: 'external', title: '改期', body: '周五两点' });
    await app.router.drainInbox();
    app.dispose();

    app = createAutopilot(ctx, config);
    assert.equal(await app.router.drainInbox(), 1);
    const triage = [...agents.values()].find((agent) => agent.id.startsWith('autopilot-triage-'))!;
    app.router.recordTriageVerdict(triage.id, { verdict: 'ESCALATE', summary: '改期' });
    const prompt = ctx.sessionController.prompt;
    ctx.sessionController.prompt = async () => ({ accepted: false });
    emit('agent/status', { agent: triage, status: 'idle' });
    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.equal(app.inbox.pending().length, 1);

    ctx.sessionController.prompt = prompt;
    // Premature agent/status: idle emitted before sendToSession must NOT prematurely destroy or escalate triage
    const origSelectModel = ctx.sessionController.selectModel;
    ctx.sessionController.selectModel = async (req) => {
      const res = await origSelectModel!(req);
      const created = agents.get(req.sessionId);
      if (created && req.sessionId.startsWith('autopilot-triage-')) {
        emit('agent/status', { agent: created, status: 'idle' });
      }
      return res;
    };
    assert.equal(await app.router.drainInbox(), 1);
    ctx.sessionController.selectModel = origSelectModel;
    const retry = [...agents.values()].find((agent) => agent.id.startsWith('autopilot-triage-'))!;
    assert.ok(retry, 'triage session should survive pre-dispatch idle event');
    emit('agent/error', { agent: retry, error: new Error('timeout') });
    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.match(agents.get(app.router.masterSessionId)!.prompts.at(-1)!.text, /周五两点/);
    assert.equal(app.inbox.pending().length, 0);

    // router.dispose() releases in-flight inbox leases even when reusing the same EventInbox instance
    app.inbox.enqueue({ dedupeKey: 'dispose-lease', kind: 'external', title: '释放租约', body: '内容' });
    assert.equal(await app.router.drainInbox(), 1);
    assert.equal(app.inbox.claimPending().length, 0);
    app.router.dispose();
    assert.equal(app.inbox.claimPending().length, 1);
  } finally {
    app.dispose();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 3 Single Source of Truth: board.md mechanical header projection, workspace profile.md proposal workflow, and long_term Git dirty audit', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-p3-'));
  const nowIso = '2026-12-04T04:00:00.000Z';
  const { ctx, agents, emit } = createFakeDshContext();
  const app = createAutopilot(ctx, {
    stateDir: dir,
    defaultCwd: '/tmp/proj-a',
    heartbeatMinutes: 60,
    now: () => new Date(nowIso),
  });

  const server = createServer((req, res) => {
    void app.bridge.handleHttp(req, res);
  });

  try {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as { port: number }).port;
    const baseUrl = `http://127.0.0.1:${port}/api/autopilot`;

    // 1) board.md Single Source of Truth: Agent writes narrative only; tasks.json drives YAML header automatically
    const narrativeRel = app.router.writeWorkspaceBoardNarrative(
      '/tmp/proj-a',
      '---\nstatus: stale_manual_status\n---\n\n## 当前目标\n打通双轨记忆\n\n## 下一步\n完成 Phase 3',
    );
    assert.match(narrativeRel, /board\.md$/);

    const initialBoard = app.memory.readMarkdownFile(narrativeRel)!.content;
    assert.match(initialBoard, /status: idle/);
    assert.doesNotMatch(initialBoard, /stale_manual_status/);
    assert.match(initialBoard, /打通双轨记忆/);

    // Creating a high-priority triage task auto-updates board.md mechanical YAML while preserving narrative verbatim
    const task = await app.router.createTask({
      title: '核心接口重构',
      prompt: '重构接口',
      cwd: '/tmp/proj-a',
      priority: 2,
      startMode: 'triage',
    });
    const afterCreateBoard = app.memory.readMarkdownFile(narrativeRel)!.content;
    assert.match(afterCreateBoard, /status: active/);
    assert.match(afterCreateBoard, /priority: urgent/);
    assert.match(afterCreateBoard, /waiting_on: user/);
    assert.match(afterCreateBoard, new RegExp(task.sessionId));
    assert.match(afterCreateBoard, /triage=1/);
    assert.match(afterCreateBoard, /打通双轨记忆/);

    // Completing task returns board.md status to idle automatically
    app.router.completeTask(task.id);
    const afterDoneBoard = app.memory.readMarkdownFile(narrativeRel)!.content;
    assert.match(afterDoneBoard, /status: idle/);
    assert.match(afterDoneBoard, /active_sessions: \[\]/);
    assert.match(afterDoneBoard, /完成 Phase 3/);

    // 2) Workspace profile.md proposal workflow + Master pickup
    const filesRes1 = await fetch(`${baseUrl}/memory/files`);
    const filesBody1 = (await filesRes1.json()) as {
      audit: { clean: boolean };
      workspaceProfiles: Array<{ path: string; hasProfile: boolean; profileRelPath: string }>;
    };
    assert.equal(filesBody1.audit.clean, true);
    const projAProfile = filesBody1.workspaceProfiles.find((w) => w.path === '/tmp/proj-a')!;
    assert.ok(projAProfile);
    assert.equal(projAProfile.hasProfile, false);

    // Trigger profile proposal worker via HTTP
    const profileReqRes = await fetch(`${baseUrl}/memory/workspace-profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cwd: '/tmp/proj-a', title: 'proj-a' }),
    });
    assert.equal(profileReqRes.status, 201);
    const profileReqBody = (await profileReqRes.json()) as { task: { id: string; sessionId: string }; profileRelPath: string };
    assert.equal(profileReqBody.profileRelPath, projAProfile.profileRelPath);
    const profileWorker = agents.get(profileReqBody.task.sessionId)!;
    assert.ok(profileWorker);
    assert.match(profileWorker.prompts[0]!.text, /≤ 300 tokens/);
    assert.match(profileWorker.prompts[0]!.text, new RegExp(projAProfile.profileRelPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

    profileWorker.status = 'running';
    app.router.recordWorkerReport(profileReqBody.task.id, { status: 'blocked', summary: '等待审批' });
    assert.match(app.memory.readMarkdownFile(narrativeRel)!.content, /status: running/);
    profileWorker.status = 'idle';
    emit('agent/status', { agent: profileWorker, status: 'idle' });
    assert.match(app.memory.readMarkdownFile(narrativeRel)!.content, /status: needs_you/);

    // Unstructured worker idle syncs board.md once directly to needs_you (no transient active write)
    const plainTask = await app.router.createTask({
      title: '普通子任务结束同步验证',
      prompt: '执行任务',
      cwd: '/tmp/proj-a',
      startMode: 'running',
    });
    const plainWorker = agents.get(plainTask.sessionId)!;
    plainWorker.status = 'running';
    emit('agent/status', { agent: plainWorker, status: 'running' });
    assert.match(app.memory.readMarkdownFile(narrativeRel)!.content, /status: running/);
    plainWorker.events.push({
      type: 'assistant/message',
      seq: 2,
      time: Date.now(),
      data: { message: { role: 'assistant', content: [{ type: 'text', text: '普通子任务已完成交付。' }] } },
    });
    const boardWrites: string[] = [];
    const cache = app.memory.dual.cache;
    const recordWrite = cache.markWritten.bind(cache);
    cache.markWritten = (absPath, content) => {
      if (absPath === join(dir, narrativeRel) && content !== undefined) boardWrites.push(readFileSync(absPath, 'utf8'));
      recordWrite(absPath, content);
    };
    plainWorker.status = 'idle';
    emit('agent/status', { agent: plainWorker, status: 'idle' });
    cache.markWritten = recordWrite;
    assert.equal(boardWrites.length, 1, 'unstructured worker idle must write board.md only once');
    assert.match(boardWrites[0]!, /status: needs_you/);
    app.router.completeTask(plainTask.id);
    app.router.completeTask(profileReqBody.task.id);

    // Staged-only modification is visible in audit diffPreview (relative to HEAD), and empty paths[] commits nothing
    const gitDir = join(dir, 'long_term');
    const git = (...args: string[]) => execFileSync('git', args, { cwd: gitDir, encoding: 'utf8' });
    const personaAbs = join(gitDir, 'global', 'persona.md');
    const originalPersona = readFileSync(personaAbs, 'utf8');
    writeFileSync(personaAbs, `${originalPersona}\n- STAGED_ONLY_ROGUE_LINE\n`);
    git('add', '--', 'global/persona.md');
    const stagedOnlyAudit = app.memory.auditLongTerm();
    assert.equal(stagedOnlyAudit.clean, false);
    assert.match(stagedOnlyAudit.diffPreview ?? '', /STAGED_ONLY_ROGUE_LINE/);
    assert.equal(app.memory.dual.commitLongTerm('should-not-commit-all', []).committed, false);
    assert.equal(git('show', 'HEAD:global/persona.md'), originalPersona);

    // Unrelated staged and unstaged changes survive approval of a new file.
    writeFileSync(personaAbs, 'staged persona');
    git('add', '--', 'global/persona.md');
    writeFileSync(personaAbs, `${originalPersona}\n- ROGUE_UNAPPROVED_INJECTION\n`);
    writeFileSync(join(gitDir, 'global', 'rogue.md'), '# Unauthorized\n');

    // Simulate proposal card created & approved -> profile.md lands in long_term/ and enters Master context
    const card = app.memory.createProposal({
      sourceSession: profileReqBody.task.sessionId,
      suggestedTarget: projAProfile.profileRelPath,
      action: 'new_file',
      content: '## 项目定位\nproj-a 是核心实验平台。\n\n## 关键铁律\n严禁直接写生产库。',
      evidence: '来自 README.md 首段',
    });
    assert.equal(app.memory.approveProposal(card.candidateId).committed, true);
    assert.equal(git('show', 'HEAD:global/persona.md'), originalPersona);
    assert.equal(git('show', ':global/persona.md'), 'staged persona');

    const profilesAfter = app.router.listWorkspaceProfileStatuses();
    assert.equal(profilesAfter.find((w) => w.path === '/tmp/proj-a')?.hasProfile, true);
    const masterCompiled = app.router.compileMasterContext();
    assert.match(masterCompiled.staticPrefix, /proj-a 是核心实验平台/);

    // 3) Host-side long_term/ Git dirty audit: detect rogue direct edits + revert + acknowledge commit
    const auditRes = await fetch(`${baseUrl}/memory/audit`);
    assert.equal(auditRes.status, 200);
    const { audit: dirtyAudit } = (await auditRes.json()) as {
      audit: { clean: boolean; dirtyFiles: Array<{ status: string; relPath: string }>; diffPreview?: string };
    };
    assert.equal(dirtyAudit.clean, false);
    assert.ok(dirtyAudit.dirtyFiles.some((f) => f.relPath === 'long_term/global/persona.md' && f.status === 'modified'));
    assert.ok(dirtyAudit.dirtyFiles.some((f) => f.relPath === 'long_term/global/rogue.md' && f.status === 'untracked'));
    assert.match(dirtyAudit.diffPreview ?? '', /ROGUE_UNAPPROVED_INJECTION/);

    // Revert restores clean state and removes untracked rogue file
    const revertRes = await fetch(`${baseUrl}/memory/audit/revert`, { method: 'POST' });
    assert.equal(revertRes.status, 200);
    const { audit: cleanAfterRevert } = (await revertRes.json()) as { audit: { clean: boolean; dirtyFiles: unknown[] } };
    assert.equal(cleanAfterRevert.clean, true);
    assert.equal(cleanAfterRevert.dirtyFiles.length, 0);
    assert.equal(readFileSync(personaAbs, 'utf8'), originalPersona);

    // Acknowledge external intentional edit creates clean Git commit
    writeFileSync(personaAbs, `${originalPersona}\n- INTENTIONAL_EXTERNAL_EDIT\n`, 'utf8');
    const commitRes = await fetch(`${baseUrl}/memory/audit/commit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'memory(audit): manual vim edit' }),
    });
    assert.equal(commitRes.status, 200);
    const commitBody = (await commitRes.json()) as { committed: boolean; commitHash?: string; audit: { clean: boolean } };
    assert.equal(commitBody.committed, true);
    assert.ok(commitBody.commitHash);
    assert.equal(commitBody.audit.clean, true);

    // Unborn HEAD repository: audit shows cached diff and revert unstages safely without throwing
    const unbornDir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-unborn-'));
    try {
      const { DualMemoryStore } = await import('../src/dual-memory.ts');
      const unbornDual = new DualMemoryStore(unbornDir);
      rmSync(join(unbornDir, 'long_term', '.git'), { recursive: true, force: true });
      execFileSync('git', ['init', '-q'], { cwd: join(unbornDir, 'long_term') });
      execFileSync('git', ['add', '--', 'global/persona.md'], { cwd: join(unbornDir, 'long_term') });
      const unbornAudit = unbornDual.auditLongTermDirtyState();
      assert.equal(unbornAudit.clean, false);
      assert.match(unbornAudit.diffPreview ?? '', /总管人设与调度原则/);
      const afterUnbornRevert = unbornDual.revertLongTermDirty();
      assert.equal(afterUnbornRevert.clean, false);
      assert.ok(readFileSync(join(unbornDir, 'long_term', 'global', 'persona.md'), 'utf8').includes('总管人设与调度原则'));
    } finally {
      rmSync(unbornDir, { recursive: true, force: true });
    }
  } finally {
    app.dispose();
    server.close();
    server.closeAllConnections?.();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 4 converged 4-tool surface & autopilot-memory skill: memory_find index+search, Worker isolation, runtime_write guardrails, structured propose', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-p4-'));
  const { ctx, agents } = createFakeDshContext();
  const app = createAutopilot(ctx, {
    stateDir: dir,
    defaultCwd: '/tmp/proj-a',
    heartbeatMinutes: 60,
    now: () => new Date('2026-12-04T05:00:00.000Z'),
  });

  try {
    await app.router.ensureMaster();
    const master = agents.get('autopilot-master')!;

    // Verify Master has the exact converged 4 memory/sync tools and no legacy duplicates
    assert.equal(master.tools.has('autopilot_context_sync'), true);
    assert.equal(master.tools.has('autopilot_memory_find'), true);
    assert.equal(master.tools.has('autopilot_runtime_write'), true);
    assert.equal(master.tools.has('autopilot_memory_propose'), true);
    assert.equal(master.tools.has('autopilot_memory_search'), false);
    assert.equal(master.tools.has('autopilot_memory_save'), false);

    // Seed workspace A and workspace B notes with headings & tags
    const { projectKeyForCwd } = await import('../src/store.ts');
    const wsKeyA = projectKeyForCwd('/tmp/proj-a');
    const wsKeyB = projectKeyForCwd('/tmp/proj-b');
    app.memory.writeMarkdownFile(
      `long_term/workspaces/${wsKeyA}/knowledge/caching.md`,
      '---\ntags: [kv-cache, deepseek]\n---\n# 缓存设计\n\n## 前缀冻结\n两次压缩间保持 systemPrompt 字节不变。\n\n## 尾部增量\n动态面板走 Delta 追加。\n',
    );
    app.memory.writeMarkdownFile(
      `long_term/workspaces/${wsKeyB}/rules.md`,
      '# Secret Project B Rules\n\n## 机密规范\nPROJECT_B_CONFIDENTIAL_SECRET\n',
    );

    // Scoped traversal must match filtering the full index, including order and the shared profile.
    const allEntries = app.memory.listMarkdownIndex();
    for (const track of ['long_term', 'runtime'] as const) {
      const onTrack = allEntries.filter((entry) => entry.track === track);
      assert.equal(app.memory.dual.countMarkdownFiles(track), onTrack.length);
      const workerEntries = app.memory.find({ track, workerCwd: '/tmp/proj-a' }).entries;
      assert.deepEqual(workerEntries, onTrack.filter((entry) =>
        entry.workspaceId === wsKeyA || entry.relPath === 'long_term/global/user_profile.md',
      ));
    }
    const added = join(dir, 'long_term', 'workspaces', wsKeyA, 'new.md');
    writeFileSync(added, '# External edit');
    assert.equal(app.memory.dual.countMarkdownFiles('long_term'), allEntries.filter((e) => e.track === 'long_term').length + 1);
    assert.ok(app.memory.find({ workerCwd: '/tmp/proj-a' }).entries?.some((entry) => entry.absPath === added));
    rmSync(added);
    assert.ok(!app.memory.find({ workerCwd: '/tmp/proj-a' }).entries?.some((entry) => entry.absPath === added));

    // 1) Master autopilot_memory_find (index mode + headings + tags + absPath)
    const masterFind = master.tools.get('autopilot_memory_find')!;
    const idxOut = (await masterFind.execute({ track: 'long_term', workspaceId: '/tmp/proj-a' }, {})) as {
      mode: string;
      entries: Array<{ relPath: string; absPath: string; headings?: string[]; tags?: string[] }>;
    };
    assert.equal(idxOut.mode, 'index');
    const cacheDoc = idxOut.entries.find((e) => e.relPath.endsWith('/knowledge/caching.md'))!;
    assert.ok(cacheDoc);
    assert.ok(cacheDoc.absPath.endsWith('caching.md'));
    assert.deepEqual(cacheDoc.headings, ['前缀冻结', '尾部增量']);
    assert.deepEqual(cacheDoc.tags, ['kv-cache', 'deepseek']);

    // Master search mode matches headings & tags and returns matchedHeading + absPath
    const searchOut = (await masterFind.execute({ query: '前缀冻结', track: 'all' }, {})) as {
      mode: string;
      hits: Array<{ relPath: string; absPath?: string; matchedHeading?: string }>;
    };
    assert.equal(searchOut.mode, 'search');
    assert.equal(searchOut.hits[0]!.relPath, `long_term/workspaces/${wsKeyA}/knowledge/caching.md`);
    assert.equal(searchOut.hits[0]!.matchedHeading, '前缀冻结');
    assert.ok(searchOut.hits[0]!.absPath);

    // 2) Master autopilot_runtime_write: allows dispatch_state.md shortcut, rejects long_term/ and worker boards
    const masterWrite = master.tools.get('autopilot_runtime_write')!;
    const dsRes = (await masterWrite.execute(
      { path: 'dispatch_state.md', content: '# Dispatch\n\n## 当前重点\nPhase 4 收尾验收。', mode: 'overwrite' },
      {},
    )) as { written: boolean; relPath: string };
    assert.equal(dsRes.written, true);
    assert.equal(dsRes.relPath, 'runtime/orchestrator/dispatch_state.md');
    assert.match(app.memory.readMarkdownFile(dsRes.relPath)!.content, /Phase 4 收尾验收/);

    await assert.rejects(
      () => masterWrite.execute({ path: 'long_term/global/persona.md', content: 'hack' }, {}),
      /read-only|outside System A/i,
    );
    await assert.rejects(
      () => masterWrite.execute({ path: `runtime/workspaces/${wsKeyA}/board.md`, content: 'cross' }, {}),
      /Master may only write/i,
    );

    // 3) Worker isolation & shortcuts: board.md auto-projects YAML header; cannot read/write workspace B or long_term/
    const taskA = await app.router.createTask({
      title: '测试工具收敛',
      prompt: '更新面板并提议规则',
      cwd: '/tmp/proj-a',
      priority: 1,
    });
    const workerA = agents.get(taskA.sessionId)!;
    assert.equal(workerA.tools.has('autopilot_memory_find'), true);
    assert.equal(workerA.tools.has('autopilot_runtime_write'), true);
    assert.equal(workerA.tools.has('autopilot_memory_propose'), true);
    assert.equal(workerA.tools.has('autopilot_context_sync'), false);

    // Worker find cannot see workspace B secrets
    const workerFind = workerA.tools.get('autopilot_memory_find')!;
    const workerLeakCheck = (await workerFind.execute({ query: 'PROJECT_B_CONFIDENTIAL_SECRET' }, {})) as {
      hits: unknown[];
    };
    assert.equal(workerLeakCheck.hits.length, 0, 'Worker must be isolated from other workspaces');

    // Worker writes board.md narrative using shortcut -> YAML header projected automatically from tasks.json
    const workerWrite = workerA.tools.get('autopilot_runtime_write')!;
    const boardRes = (await workerWrite.execute(
      { path: 'board.md', content: '## 当前目标\n验证 4 工具闭环\n\n## 下一步\n提交提案' },
      {},
    )) as { written: boolean; relPath: string; boardHeaderProjected?: boolean };
    assert.equal(boardRes.written, true);
    assert.equal(boardRes.boardHeaderProjected, true);
    const boardText = app.memory.readMarkdownFile(boardRes.relPath)!.content;
    assert.match(boardText, /priority: high/);
    assert.match(boardText, new RegExp(taskA.sessionId));
    assert.match(boardText, /验证 4 工具闭环/);

    // Worker writes scratchpad.md and is refused from writing workspace B or long_term/
    const spRes = (await workerWrite.execute(
      { path: 'scratchpad.md', content: '## 调研发现\n- 确认 4 工具契约。', mode: 'overwrite' },
      {},
    )) as { written: boolean; relPath: string };
    assert.equal(spRes.relPath, `runtime/workspaces/${wsKeyA}/scratchpad.md`);

    await assert.rejects(
      () => workerWrite.execute({ path: `runtime/workspaces/${wsKeyB}/scratchpad.md`, content: 'bad' }, {}),
      /Worker may only write its own workspace/i,
    );
    await assert.rejects(
      () => workerWrite.execute({ path: 'long_term/global/user_profile.md', content: 'bad' }, {}),
      /read-only|outside System A/i,
    );

    // 4) Enhanced autopilot_memory_propose stages rich proposal card with shortcut target, section, action, evidence
    const workerPropose = workerA.tools.get('autopilot_memory_propose')!;
    const propOut = (await workerPropose.execute(
      {
        content: 'Cordis 4 必须使用 ctx.effect 注册卸载清理，避免热重载泄漏。',
        suggestedTarget: 'rules.md',
        suggestedSection: '## DSH 运行时铁律',
        action: 'replace_section',
        evidence: '实测 Cordis 4 不触发 dispose 事件。',
      },
      {},
    )) as {
      queuedInCandidates: boolean;
      card: { suggestedTarget: string; suggestedSection?: string; action: string; evidence?: string };
    };
    assert.equal(propOut.queuedInCandidates, true);
    assert.equal(propOut.card.suggestedTarget, `long_term/workspaces/${wsKeyA}/rules.md`);
    assert.equal(propOut.card.suggestedSection, '## DSH 运行时铁律');
    assert.equal(propOut.card.action, 'replace_section');
    assert.equal(propOut.card.evidence, '实测 Cordis 4 不触发 dispose 事件。');

    // 5) Verify skills/autopilot-memory/ is default-enabled, injected into Master & Worker prompts, and opt-outtable
    assert.deepEqual(app.store.readSettings().enabledSkills, ['autopilot-memory']);
    const masterPromptWithSkill = master.sections.get('dsh-autopilot')!();
    assert.match(masterPromptWithSkill, /内置技能：autopilot-memory/);
    assert.match(masterPromptWithSkill, /Pre-Compaction Flush/);

    assert.deepEqual(taskA.skills, ['autopilot-memory']);
    const workerPromptWithSkill = workerA.sections.get('dsh-autopilot')!();
    assert.match(workerPromptWithSkill, /内置技能：autopilot-memory/);
    assert.match(workerPromptWithSkill, /2-Action 落盘规则/);
    assert.match(workerPromptWithSkill, new RegExp(`plans/${taskA.id}\\.md`));
    assert.match(workerPromptWithSkill, /计划重读软要求/);
    assert.match(workerPromptWithSkill, /核实后再打 `\[x\]`/);
    assert.match(workerPromptWithSkill, /交付前阶段全完成自检/);

    // Older empty skill lists remain enabled until the dedicated switch is explicitly disabled.
    app.store.updateSettings({ enabledSkills: [] });
    assert.deepEqual(app.store.readSettings().enabledSkills, []);
    assert.equal(app.store.readSettings().memorySkillEnabled, true);
    assert.match(app.router.compileMasterContext().staticPrefix, /内置技能：autopilot-memory/);
    app.router.syncMasterContext({ forceFull: true });
    app.store.updateSettings({ memorySkillEnabled: false });
    assert.match(app.router.syncMasterContext().text, /skill:autopilot-memory 已关闭/);
    // Active worker prompt stays byte-frozen between compactions (H8), then refreshes cleanly after true compaction.
    assert.equal(workerA.sections.get('dsh-autopilot')!(), workerPromptWithSkill);
    workerA.events.push({ type: 'compaction/summary', seq: 99, data: { compactionId: 'cmp-skill-toggle' } });
    assert.doesNotMatch(workerA.sections.get('dsh-autopilot')!(), /autopilot-memory/);
    assert.doesNotMatch(app.router.compileMasterContext().staticPrefix, /内置技能：autopilot-memory/);
    const taskNoSkill = await app.router.createTask({
      title: '无技能任务',
      prompt: '简单处理',
      cwd: '/tmp/proj-a',
    });
    const workerNoSkill = agents.get(taskNoSkill.sessionId)!;
    assert.doesNotMatch(workerNoSkill.sections.get('dsh-autopilot')!(), /内置技能：autopilot-memory/);

    const skillMd = readFileSync(join(process.cwd(), 'skills', 'autopilot-memory', 'SKILL.md'), 'utf8');
    assert.match(skillMd, /^---\r?\nname:\s*autopilot-memory\b/);
    assert.match(skillMd, /autopilot_memory_find/);
    assert.match(skillMd, /autopilot_runtime_write/);
    assert.match(skillMd, /Pre-Compaction Flush/);
    assert.ok(readFileSync(join(process.cwd(), 'skills', 'autopilot-memory', 'templates', 'board.md'), 'utf8').includes('当前目标'));
    assert.ok(readFileSync(join(process.cwd(), 'skills', 'autopilot-memory', 'examples.md'), 'utf8').includes('3-Strike'));
  } finally {
    app.dispose();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Memory model selection: user-selectable memoryModel drives workspace profile generation and DSH-native ephemeral distill session', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-mem-model-'));
  const { ctx, agents, deletedSessionIds, unpinnedSessionIds, modelSelections, emit } = createFakeDshContext();
  const app = createAutopilot(ctx, {
    stateDir: dir,
    defaultCwd: '/tmp/proj-a',
    heartbeatMinutes: 60,
    now: () => new Date('2026-12-04T06:00:00.000Z'),
  });

  const server = createServer((req, res) => {
    void app.bridge.handleHttp(req, res);
  });

  try {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as { port: number }).port;
    const baseUrl = `http://127.0.0.1:${port}/api/autopilot`;

    // 1) User chooses memoryModel & triageModel via PATCH /settings
    const patchRes = await fetch(`${baseUrl}/settings`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        memoryModel: { provider: 'deepseek-official', model: 'deepseek-reasoner' },
        triageModel: 'deepseek-flash',
      }),
    });
    assert.equal(patchRes.status, 200);
    const { settings } = (await patchRes.json()) as {
      settings: { memoryModel?: ModelSelectionSpec; triageModel?: ModelSelectionSpec };
    };
    assert.equal(settings.memoryModel?.model, 'deepseek-reasoner');
    assert.equal(settings.triageModel?.model, 'deepseek-flash');

    // 2) Workspace profile generation uses user's chosen memoryModel
    const profRes = await fetch(`${baseUrl}/memory/workspace-profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cwd: '/tmp/proj-a', title: 'proj-a' }),
    });
    assert.equal(profRes.status, 201);
    const { task: profTask } = (await profRes.json()) as { task: { sessionId: string; model?: ModelSelectionSpec } };
    assert.equal(profTask.model?.model, 'deepseek-reasoner');
    assert.equal(agents.get(profTask.sessionId)?.selectedModel?.model, 'deepseek-reasoner');

    // 3) POST /memory/distill without external API key spawns ephemeral DSH-native distill session using memoryModel
    await app.router.ensureMaster();
    const master = agents.get('autopilot-master')!;
    master.events.push(
      {
        type: 'user/message',
        seq: 1,
        time: Date.now(),
        data: { role: 'user', content: [{ type: 'text', text: '以后所有报告都优先给结论表格。' }], source: { kind: 'user' } },
      },
      {
        type: 'assistant/message',
        seq: 2,
        time: Date.now(),
        data: { message: { role: 'assistant', content: [{ type: 'text', text: '明白，以后优先给结论表格。' }] } },
      },
    );

    for (const agent of [agents.get(profTask.sessionId)!, master]) {
      for (let i = 0; i < 12; i++) {
        agent.events.push({ type: 'user/message', role: 'user', text: `${agent.id}-turn-${i}: ${'x'.repeat(800)}` });
      }
      agent.events.push({ type: 'assistant/message', text: '完成本轮任务' });
    }
    const distillRes = await fetch(`${baseUrl}/memory/distill`, { method: 'POST', body: JSON.stringify({}) });
    assert.equal(distillRes.status, 200);
    const distillBody = (await distillRes.json()) as {
      mode: string;
      sessionsChecked: number;
      sessionId: string;
      sessionIds: string[];
      model?: ModelSelectionSpec;
    };
    assert.equal(distillBody.mode, 'ephemeral-session');
    assert.equal(distillBody.sessionsChecked, 2);
    assert.equal(distillBody.sessionIds.length, 2);
    assert.equal(distillBody.sessionId, distillBody.sessionIds[0]);
    const batchPrompts = distillBody.sessionIds.map((id) => agents.get(id)!.prompts[0]!.text);
    for (const id of [profTask.sessionId, master.id]) {
      assert.equal(batchPrompts.filter((text) => text.includes(`${id}-turn-11:`)).length, 1);
    }
    assert.ok(distillBody.sessionId.startsWith('autopilot-distill-'));
    assert.equal(distillBody.model?.model, 'deepseek-reasoner');

    const distillAgent = agents.get(distillBody.sessionId)!;
    assert.ok(distillAgent);
    assert.ok(unpinnedSessionIds.includes(distillAgent.id));
    assert.ok(modelSelections.some((m) => m.sessionId === distillAgent.id && m.model === 'deepseek-reasoner'));
    // Strictly scoped tools: memory_find + memory_propose ONLY (no runtime_write, no task tools)
    assert.equal(distillAgent.tools.has('autopilot_memory_find'), true);
    assert.equal(distillAgent.tools.has('autopilot_memory_propose'), true);
    assert.equal(distillAgent.tools.has('autopilot_runtime_write'), false);
    assert.equal(distillAgent.tools.has('autopilot_task_create'), false);

    // Distill session proposes a candidate into inbox/pending/ and cleans itself up on idle
    await distillAgent.tools.get('autopilot_memory_propose')!.execute(
      {
        content: '报告输出优先给结论表格。',
        suggestedTarget: 'long_term/global/user_profile.md',
        evidence: '用户在总管对话中明确要求。',
      },
      {},
    );
    emit('agent/status', { agent: distillAgent, status: 'idle' });
    await new Promise((r) => setTimeout(r, 25));

    assert.ok(deletedSessionIds.includes(distillAgent.id), 'ephemeral distill session should clean up on idle');
    assert.ok(app.memory.listProposals('pending').some((p) => p.content.includes('结论表格')));

    // Mid-batch distill launch failure rolls back previously launched batches instead of leaving orphans
    const origPrompt = ctx.sessionController.prompt;
    let distillLaunchCount = 0;
    ctx.sessionController.prompt = async (req, signal) => {
      if (req.sessionId.startsWith('autopilot-distill-')) {
        distillLaunchCount += 1;
        if (distillLaunchCount === 2) throw new Error('second batch rate limited');
      }
      return origPrompt!(req, signal);
    };
    await assert.rejects(
      app.router.runEphemeralDistill([
        { sessionId: 's1', title: 'S1', turns: Array.from({ length: 12 }, (_, i) => ({ role: 'user', text: `a${i}:${'x'.repeat(800)}` })) },
        { sessionId: 's2', title: 'S2', turns: Array.from({ length: 12 }, (_, i) => ({ role: 'user', text: `b${i}:${'y'.repeat(800)}` })) },
      ]),
      /second batch rate limited/,
    );
    ctx.sessionController.prompt = origPrompt;
    assert.equal(
      [...agents.keys()].filter((id) => id.startsWith('autopilot-distill-') && id !== distillBody.sessionIds[1]).length,
      0,
      'rolled-back first batch session must be cleaned up when second batch fails',
    );
  } finally {
    app.dispose();
    server.close();
    server.closeAllConnections?.();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Startup perf guardrails: apply() skips eager Master hydration when persisted, MasterTelemetry ingests incrementally, and async Git matches sync', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-startup-'));
  try {
    const { apply, MasterTelemetry } = await import('../src/index.ts');
    const { ctx, services, disposeFiber } = createFakeDshContext();
    let resolveCalls = 0;
    const origResolve = ctx.sessionController.resolveAgent;
    (ctx.sessionController as { resolveAgent: typeof origResolve }).resolveAgent = async (sid) => {
      resolveCalls += 1;
      return origResolve(sid);
    };
    services.set('sessionPersistence', {
      stat: async (sid: string) => (sid === 'autopilot-master' ? { header: { id: sid } } : undefined),
    });
    services.set('loader', { await: async () => {} });

    apply(ctx, { stateDir: dir, heartbeatMinutes: 60 });
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(resolveCalls, 0, 'apply() must not eagerly hydrate an already-persisted Master session at startup');
    disposeFiber();

    // Incremental MasterTelemetry ingestion matches full scan across appends and compaction resets
    const tel = new MasterTelemetry(dir, () => new Date('2026-12-04T07:00:00.000Z'));
    const events: DshSessionEvent[] = [
      {
        type: 'assistant/message',
        seq: 1,
        time: Date.parse('2026-12-04T07:00:01.000Z'),
        data: { turn: 1, step: 1, message: { usage: { prompt_cache_hit_tokens: 4000, prompt_cache_miss_tokens: 1000, completion_tokens: 50 } } },
      },
    ];
    tel.ingestSessionEvents(events);
    tel.ingestSessionEvents(events); // O(1) unchanged hit
    assert.equal(tel.snapshot().summary.totalCacheHitTokens, 4000);
    events.push({
      type: 'assistant/message',
      seq: 2,
      time: Date.parse('2026-12-04T07:00:02.000Z'),
      data: { turn: 2, step: 1, message: { usage: { prompt_cache_hit_tokens: 6000, prompt_cache_miss_tokens: 500, completion_tokens: 60 } } },
    });
    tel.ingestSessionEvents(events); // Incremental append
    assert.equal(tel.snapshot().summary.totalCacheHitTokens, 10000);
    assert.equal(tel.snapshot().summary.totalCacheMissTokens, 1500);
    // Simulate compaction reset (shorter event stream)
    const compacted: DshSessionEvent[] = [
      { type: 'session/compacted', seq: 3, time: Date.parse('2026-12-04T07:00:03.000Z') },
    ];
    tel.ingestSessionEvents(compacted);
    assert.equal(tel.snapshot().compactionEventsObserved, 1);
    assert.equal(tel.snapshot().summary.totalCacheHitTokens, 0);

    // Async Git helpers match sync results and listProposals respects limit
    const { DualMemoryStore } = await import('../src/dual-memory.ts');
    const dual = new DualMemoryStore(dir);
    for (let i = 1; i <= 4; i++) {
      const card = dual.createProposal({
        candidateId: `cand_lim_${i}`,
        sourceSession: 'test',
        suggestedTarget: 'long_term/global/user_profile.md',
        content: `item ${i}`,
      });
      dual.rejectProposal(card.candidateId);
    }
    assert.equal(dual.listProposals('archived', 2).length, 2);
    assert.equal(dual.countPendingProposals(), 0);
    assert.deepEqual(await dual.listGitHistoryAsync(10), dual.listGitHistory(10));
    const syncAudit = dual.auditLongTermDirtyState('2026-12-04T07:00:00.000Z');
    const asyncAudit = await dual.auditLongTermDirtyStateAsync('2026-12-04T07:00:00.000Z');
    assert.deepEqual(asyncAudit, syncAudit);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('v0.3 migration preserves Markdown, item identities and proposal sources across retry and restart', async () => {
  const { existsSync, mkdirSync, cpSync } = await import('node:fs');
  const { AutopilotStore, projectKeyForCwd, MemoryManager } = await import('../src/index.ts');
  const dir = mkdtempSync(join(tmpdir(), 'autopilot-migration-'));
  try {
    const key = projectKeyForCwd('/tmp/custom');
    const legacy = join(dir, 'memory');
    const item = { id: 'abc', content: '项目规则', createdAt: '2026-01-01', updatedAt: '2026-01-02' };
    const candidate = { id: 'abcd', content: '跨天保留', source: 'CLI', suggestedLayer: 'project', suggestedProject: '/tmp/custom', createdAt: '2026-01-01' };
    for (const path of ['projects/' + key, 'notes', 'master']) mkdirSync(join(legacy, path), { recursive: true });
    writeFileSync(join(legacy, 'candidates.json'), JSON.stringify({ candidates: [candidate, { ...candidate, id: 'duplicate' }] }));
    writeFileSync(join(legacy, 'projects', key, 'items.json'), JSON.stringify({ items: [item] }));
    writeFileSync(join(legacy, 'projects', key, 'meta.json'), JSON.stringify({ cwd: '/tmp/custom' }));
    writeFileSync(join(legacy, 'master/index.md'), '# 人工维护的总管原则\n\n第一原则');
    writeFileSync(join(legacy, 'notes/log.md'), '# 研究结论\n\n原文');
    writeFileSync(join(legacy, 'profile.md'), '# 用户偏好\n\n优先使用中文');
    cpSync(legacy, join(dir, 'backup'), { recursive: true });
    const store = new AutopilotStore(dir);
    const memory = new MemoryManager(store);
    assert.equal(existsSync(legacy), false);
    assert.deepEqual(memory.listFormal().projects.find(p => p.key === key), { key, cwd: '/tmp/custom', items: [item] });
    assert.deepEqual(memory.listCandidates(), [candidate]);
    assert.match(memory.buildContextMemoryBlock('master'), /人工维护的总管原则/);
    assert.match(memory.buildContextMemoryBlock('worker'), /优先使用中文/);
    assert.match(memory.readMarkdownFile('long_term/global/notes/log.md')!.content, /原文/);
    const history = memory.listGitHistory();
    assert.equal(history.filter(c => c.message.startsWith('memory(migrate)')).length, 1);
    cpSync(join(dir, 'backup'), legacy, { recursive: true });
    const restarted = new MemoryManager(store);
    assert.equal(existsSync(legacy), false);
    assert.deepEqual(restarted.listGitHistory(), history);
    assert.deepEqual(restarted.listCandidates(), [candidate]);
    assert.equal(restarted.updateFormal({ layer: 'project', projectCwd: '/tmp/custom', id: item.id, content: '新规则' })?.id, item.id);
    const rules = restarted.readMarkdownFile(`long_term/workspaces/${key}/rules.md`)!.content;
    assert.match(rules, /新规则/);
    assert.doesNotMatch(rules, /项目规则/);
    mkdirSync(legacy);
    writeFileSync(join(legacy, 'candidates.json'), '{');
    assert.throws(() => new MemoryManager(store));
    assert.equal(existsSync(join(legacy, 'candidates.json')), true);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('dual track editor, Git history and restore honor scope, protected files and exact historical trees', async () => {
  const { symlinkSync } = await import('node:fs');
  const { AutopilotStore, MemoryManager } = await import('../src/index.ts');
  const dir = mkdtempSync(join(tmpdir(), 'autopilot-memory-editor-'));
  try {
    const memory = new MemoryManager(new AutopilotStore(dir));
    const original = 'long_term/global/example.md';
    const renamed = 'long_term/global/sub/new.md';
    const baseline = memory.writeMarkdownFile(original, '# 原始正文').commitHash!;
    assert.match(memory.getGitCommitDiff(baseline), /\+# 原始正文/);
    assert.equal(memory.renameMarkdownFile(original, renamed).relPath, renamed);
    assert.equal(memory.readMarkdownFile(original), undefined);
    const afterRename = memory.listGitHistory()[0].hash;
    assert.equal(memory.revertLongTermToCommit(baseline, original).committed, true);
    assert.match(memory.readMarkdownFile(original)!.content, /原始正文/);
    assert.ok(memory.readMarkdownFile(renamed));
    assert.equal(memory.revertLongTermToCommit(baseline).committed, true);
    assert.equal(memory.readMarkdownFile(renamed), undefined);
    assert.equal(memory.deleteMarkdownFile(original).relPath, original);
    assert.equal(memory.revertLongTermToCommit(afterRename).committed, true);
    assert.ok(memory.readMarkdownFile(renamed));
    for (const file of ['long_term/global/persona.md', 'runtime/orchestrator/dispatch_state.md']) {
      assert.throws(() => memory.deleteMarkdownFile(file), /Protected/);
      assert.throws(() => memory.renameMarkdownFile(file, original), /Protected/);
    }
    symlinkSync(dir, join(dir, 'long_term/global/linked'));
    assert.throws(() => memory.writeMarkdownFile('long_term/global/linked/nested.md', 'x'), /Symlink/);
    assert.throws(() => memory.getGitCommitDiff('--all'), /Invalid/);
    assert.throws(() => memory.revertLongTermToCommit('ffff'));
    assert.throws(() => memory.renameMarkdownFile(renamed, 'long_term/../outside.md'), /Invalid/);
    assert.throws(() => memory.deleteMarkdownFile(original));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('Chinese search crosses both tracks and tidy reports scoped duplicates and orphan plans', async () => {
  const { AutopilotStore, MemoryManager } = await import('../src/index.ts');
  const dir = mkdtempSync(join(tmpdir(), 'autopilot-memory-find-'));
  try {
    const memory = new MemoryManager(new AutopilotStore(dir));
    const target = 'long_term/workspaces/key/rules.md';
    memory.writeMarkdownFile(target, '# 存储规范\n\n## 约定\n缓存压缩采用增量记录。');
    memory.writeRuntimeMarkdown('runtime/workspaces/key/plans/missing.md', '## 设计\n读写缓存需要重试。');
    const hits = memory.find({ query: '缓存压缩策略', workspaceId: 'key' }).hits!;
    assert.deepEqual(hits.map(h => h.track), ['long_term', 'runtime']);
    assert.equal(hits[0].matchedHeading, '约定');
    assert.equal(hits[1].matchedHeading, '设计');
    assert.ok(hits.every(h => h.workspaceId === 'key' && h.updatedAt));
    assert.deepEqual(memory.find({ query: '缓存', workspaceId: 'other' }).hits, []);
    const line = 'Deduplicate durable developer environment settings before generating proposals.';
    for (const content of [line, line.toUpperCase(), line + '!', '缓存压缩采用增量记录。']) {
      memory.createProposal({ sourceSession: 'worker', suggestedTarget: target, content });
    }
    memory.writeRuntimeMarkdown('runtime/orchestrator/dispatch_state.md', '超'.repeat(2401));
    const report = memory.tidyMemories();
    assert.equal(report.deduplicatedCandidates, 3);
    assert.deepEqual([report.exactDuplicates, report.similarDuplicates, report.alreadyInTarget], [1, 1, 1]);
    assert.ok(report.runtimeWarnings.some(w => w.includes('dispatch_state.md')));
    assert.ok(report.runtimeWarnings.some(w => w.includes('plans/missing.md')));
    assert.equal(memory.listProposals('pending').length, 1);
    const archived = memory.listProposals('archived')[0];
    const restored = memory.restoreArchivedProposal(archived.candidateId);
    assert.equal(restored.status, 'pending');
    assert.equal(memory.listProposals('archived').length, 2);
    assert.equal(memory.listProposals('pending').length, 2);
    assert.throws(() => memory.restoreArchivedProposal('../x'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('Bundled DSH registration, bootstrap, frozen previews and reviewed consolidation through HTTP', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'autopilot-bootstrap-'));
  const { ctx, agents, disposeFiber } = createFakeDshContext();
  const registered: string[] = [];
  ctx.skills!.register = (skill) => {
    assert.equal(skill.name, 'autopilot-memory');
    assert.match(skill.content, /Pre-Compaction Flush/);
    assert.equal(skill.source, 'bundled');
    assert.equal(skill.resourceBase.kind, 'directory');
    assert.ok(readFileSync(skill.path, 'utf8').includes(skill.content));
    assert.deepEqual(skill.invocation, { modelInvocable: true, userInvocable: true });
    registered.push(skill.name);
    return () => { registered.splice(registered.indexOf(skill.name), 1); };
  };
  const injected: string[] = [];
  ctx.inject = (deps, callback) => { injected.push(...deps); callback(ctx); };
  const app = createAutopilot(ctx, { stateDir: dir, heartbeatMinutes: 60 });
  const server = createServer((req, res) => void app.bridge.handleHttp(req, res));
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + (server.address() as { port: number }).port + '/api/autopilot';
  try {
    assert.ok(injected.includes('skills'));
    assert.deepEqual(registered, ['autopilot-memory']);
    const before = await (await fetch(base + '/bootstrap')).json();
    assert.equal(before.masterReady, false);
    assert.equal(before.workspaces[0].boardReady, false);
    const start = await (await fetch(base + '/bootstrap', { method: 'POST', body: JSON.stringify({ ensureMaster: true }) })).json();
    assert.equal(start.masterReady, true);
    assert.equal(start.workspaces[0].boardReady, true);
    assert.equal(start.workspaces[0].profileReady, false);
    const preview = async (role: string) => (await fetch(base + '/memory/context-preview?role=' + role + '&cwd=/tmp/proj-a')).json();
    const master = agents.get(app.router.masterSessionId)!;
    const worker = await app.router.createTask({ title: 'worker', prompt: 'test', cwd: '/tmp/proj-a', skills: ['git-review'] });
    let masterView = await preview('master');
    assert.equal(masterView.sections[0].content, master.sections.get('dsh-autopilot')!());
    assert.match(masterView.sections[1].content, /运行态全局面板/);
    const workerView = await preview('worker');
    assert.equal(workerView.sections[0].content, agents.get(worker.sessionId)!.sections.get('dsh-autopilot')!());
    assert.match(workerView.sections[0].content, /内置技能：autopilot-memory/);
    assert.ok(workerView.estimatedTokens > 0);
    assert.equal(app.router.syncMasterContext().mode, 'full', 'preview must not acknowledge the master dashboard');
    app.store.updateSettings({ enabledSkills: [], memorySkillEnabled: false, memoryModel: { provider: 'p', model: 'mem' } });
    masterView = await preview('master');
    assert.match(masterView.sections[0].content, /内置技能：autopilot-memory/);
    assert.match(masterView.sections[1].content, /skill:autopilot-memory 已关闭/);
    assert.doesNotMatch((await preview('worker')).sections[0].content, /autopilot-memory/);
    master.events.push({ type: 'session/compaction' });
    assert.doesNotMatch((await preview('master')).sections[0].content, /autopilot-memory/);
    app.memory.writeMarkdownFile('long_term/global/notes/reference.md', '## Resources\nold');
    const launched = await (await fetch(base + '/memory/consolidate', { method: 'POST' })).json();
    const agent = agents.get(launched.sessionId)!;
    assert.equal(agent.selectedModel?.model, 'mem');
    assert.deepEqual([...agent.tools.keys()].sort(), ['autopilot_memory_find', 'autopilot_memory_propose']);
    assert.match(agent.prompts[0]!.text, /replace_section/);
    assert.match(agent.prompts[0]!.text, /Resources/);
    const args = { content: 'combined', suggestedTarget: 'long_term/global/notes/reference.md', suggestedSection: '## Resources' };
    await assert.rejects(agent.tools.get('autopilot_memory_propose')!.execute(args, {}), /replace_section/);
    await assert.rejects(agent.tools.get('autopilot_memory_propose')!.execute({
      ...args, action: 'replace_section', suggestedSection: '### Resources',
    }, {}), /heading not found/);
    await agent.tools.get('autopilot_memory_propose')!.execute({ ...args, action: 'replace_section' }, {});
    assert.equal(app.memory.listProposals('pending')[0]!.action, 'replace_section');
    assert.equal(app.memory.readMarkdownFile(args.suggestedTarget)!.content.trim(), '## Resources\nold');
  } finally {
    disposeFiber();
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
  assert.deepEqual(registered, []);
});

test('Idle journals persist complete turns and retry failed deltas across restarts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'autopilot-journal-'));
  const first = createFakeDshContext();
  const app = createAutopilot(first.ctx, { stateDir: dir, heartbeatMinutes: 60 });
  try {
    await app.router.ensureMaster();
    const master = first.agents.get(app.router.masterSessionId)!;
    master.events.push({ type: 'user/message', seq: 1, text: 'Please record this useful example.' });
    first.emit('agent/status', { agent: master, status: 'idle' });
    assert.equal((await app.router.distillPending()).sessionsChecked, 0, 'incomplete turn stays pending');
    master.events.push({ type: 'assistant/message', seq: 2, text: 'Here is the complete result.' });
    first.emit('agent/status', { agent: master, status: 'idle' });
    first.emit('agent/status', { agent: master, status: 'idle' });
    const readLog = () => readFileSync(join(dir, 'runtime/orchestrator/sessions/autopilot-master.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
    assert.deepEqual(readLog().map(turn => [turn.event_id, turn.turn_complete]), [[1, true], [2, true]]);
    const task = await app.router.createTask({ title: 'Journal', cwd: '/tmp/proj-a', prompt: 'Worker first request.' });
    const agent = first.agents.get(task.sessionId)!;
    agent.events.push({ type: 'assistant/message', seq: 2, text: 'Worker done.' });
    first.emit('agent/status', { agent, status: 'idle' });
    const workerLog = join(dir, 'runtime/workspaces', projectKeyForCwd(task.cwd), 'sessions', task.sessionId + '.jsonl');
    assert.match(readFileSync(workerLog, 'utf8'), /Worker done\./);
    const launched = await app.router.distillPending();
    assert.equal(launched.sessionsChecked, 2);
    assert.equal((await app.router.distillPending()).sessionsChecked, 0);
    for (const id of launched.sessionIds) {
      const distiller = first.agents.get(id)!;
      if (distiller.prompts[0]!.text.includes('Worker done.')) first.emit('agent/status', { agent: distiller, status: 'idle' });
      else first.emit('agent/error', { agent: distiller, error: new Error('upstream unavailable') });
    }
    app.dispose();
    const second = createFakeDshContext();
    const reopened = createAutopilot(second.ctx, { stateDir: dir, heartbeatMinutes: 60 });
    try {
      assert.equal(second.agents.size, 0);
      const retry = await reopened.router.distillPending();
      assert.equal(retry.sessionsChecked, 1);
      const retried = second.agents.get(retry.sessionId!)!;
      assert.match(retried.prompts[0]!.text, /Here is the complete result/);
      second.emit('agent/status', { agent: retried, status: 'idle' });
      assert.equal((await reopened.router.distillPending()).sessionsChecked, 0);
      const cursor = JSON.parse(readFileSync(join(dir, 'runtime/orchestrator/distill_cursors.json'), 'utf8'));
      assert.deepEqual(cursor, { [task.sessionId]: 2, 'autopilot-master': 2 });
    } finally { reopened.dispose(); }
  } finally {
    app.dispose();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Split journal batches retain out-of-order receipts across restart and upstream failures leave the cursor retryable', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'autopilot-partial-receipt-'));
  const first = createFakeDshContext();
  const app = createAutopilot(first.ctx, { stateDir: dir, heartbeatMinutes: 60 });
  const source = { sessionId: 'autopilot-master', title: 'master' };
  const now = new Date().toISOString();
  try {
    app.memory.dual.appendSessionTurnsDelta(source, [{ role: 'assistant', text: 'a'.repeat(14_500) + 'second chunk marker' }], now);
    const batch = await app.router.distillPending();
    assert.equal(batch.sessionIds.length, 2);
    const [later, earlier] = [...batch.sessionIds].reverse().map(id => first.agents.get(id)!);
    first.emit('agent/status', { agent: later, status: 'idle' });
    first.emit('agent/error', { agent: earlier, error: new Error('stream interrupted') });
    const reopenedHost = createFakeDshContext();
    app.dispose();
    const reopened = createAutopilot(reopenedHost.ctx, { stateDir: dir, heartbeatMinutes: 60 });
    try {
      const retry = await reopened.router.distillPending();
      assert.equal(retry.sessionIds.length, 1);
      const remaining = reopenedHost.agents.get(retry.sessionId!)!;
      assert.doesNotMatch(remaining.prompts[0]!.text, /second chunk marker/);
      reopenedHost.emit('agent/status', { agent: remaining, status: 'idle' });
      assert.equal((await reopened.router.distillPending()).sessionsChecked, 0);
    } finally { reopened.dispose(); }

    let unavailable = true;
    const external = createAutopilot(createFakeDshContext().ctx, {
      stateDir: dir, heartbeatMinutes: 60,
      memoryDistiller: { enabled: true, baseUrl: 'https://example.invalid', apiKey: 'test', model: 'test' },
      fetchImpl: async () => unavailable ? new Response('temporarily offline', { status: 503 }) :
        Response.json({ choices: [{ message: { content: JSON.stringify({ profileAdditions: ['Prefer concise reports.'] }) } }] }),
    });
    try {
      external.memory.dual.appendSessionTurnsDelta(source, [{ role: 'assistant', text: 'This is a new completed conversation.' }], now);
      await assert.rejects(external.router.distillPending(), /503: temporarily offline/);
      unavailable = false;
      assert.equal((await external.router.distillPending()).candidatesAdded, 1);
      assert.equal((await external.router.distillPending()).sessionsChecked, 0);
    } finally { external.dispose(); }
  } finally {
    app.dispose();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Review hardening: Cordis 4 persistence guard, git-less migration, exact line replacement, rollback cleanup, and reactive skill toggle', async () => {
  // 1) Candidates-only migration when long_term/global/*.md pre-exist WITHOUT .git + prefix-colliding CRLF bullets
  const migDir = mkdtempSync(join(tmpdir(), 'autopilot-mig-edge-'));
  try {
    mkdirSync(join(migDir, 'long_term', 'global'), { recursive: true });
    writeFileSync(join(migDir, 'long_term', 'global', 'persona.md'), '# Persona\r\n', 'utf8');
    writeFileSync(join(migDir, 'long_term', 'global', 'proactive_policy.md'), '# Policy\r\n', 'utf8');
    writeFileSync(
      join(migDir, 'long_term', 'global', 'user_profile.md'),
      '# User Profile\r\n\r\n- 语言风格：中文，简洁\r\n- 语言风格：中文\r\n',
      'utf8',
    );
    mkdirSync(join(migDir, 'memory', 'all-projects'), { recursive: true });
    writeFileSync(
      join(migDir, 'memory', 'all-projects', 'items.json'),
      JSON.stringify({
        items: [{ id: 'exact1', content: '语言风格：中文', createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }],
      }),
      'utf8',
    );
    writeFileSync(
      join(migDir, 'memory', 'candidates.json'),
      JSON.stringify({
        candidates: [{ id: 'cand1', content: '偏好简短摘要', source: 'legacy', suggestedLayer: 'all-projects', createdAt: '2026-12-01T00:00:00Z' }],
      }),
      'utf8',
    );
    const store1 = new AutopilotStore(migDir);
    const mem1 = new MemoryManager(store1);
    const migratedProfile = mem1.readMarkdownFile('long_term/global/user_profile.md')!.content;
    assert.ok(migratedProfile.includes('- 语言风格：中文，简洁\n'), 'prefix-matching line must remain intact');
    assert.ok(migratedProfile.includes('<!-- memory-item exact1 2026-12-01T00:00:00Z 2026-12-01T00:00:00Z -->\n- 语言风格：中文\n<!-- /memory-item -->'));
    assert.equal(existsSync(join(migDir, 'memory')), false);
    assert.equal(mem1.listProposals('pending').length, 1);

    // 1b) Pure candidates-only migration with pre-existing global .md and NO .git
    const candOnlyDir = mkdtempSync(join(tmpdir(), 'autopilot-mig-candonly-'));
    try {
      mkdirSync(join(candOnlyDir, 'long_term', 'global'), { recursive: true });
      writeFileSync(join(candOnlyDir, 'long_term', 'global', 'persona.md'), '# Persona\n', 'utf8');
      writeFileSync(join(candOnlyDir, 'long_term', 'global', 'user_profile.md'), '# Profile\n', 'utf8');
      writeFileSync(join(candOnlyDir, 'long_term', 'global', 'proactive_policy.md'), '# Policy\n', 'utf8');
      mkdirSync(join(candOnlyDir, 'memory'), { recursive: true });
      writeFileSync(
        join(candOnlyDir, 'memory', 'candidates.json'),
        JSON.stringify({
          candidates: [{ id: 'c-only', content: '仅候选迁移测试', source: 'legacy', suggestedLayer: 'all-projects', createdAt: '2026-12-01T00:00:00Z' }],
        }),
        'utf8',
      );
      const mem2 = new MemoryManager(new AutopilotStore(candOnlyDir));
      assert.equal(existsSync(join(candOnlyDir, 'memory')), false);
      assert.equal(existsSync(join(candOnlyDir, 'long_term', '.git')), true);
      assert.equal(mem2.listProposals('pending')[0]?.candidateId, 'c-only');
      assert.ok(mem2.listGitHistory().some((c) => c.message.includes('memory(migrate)')));
    } finally {
      rmSync(candOnlyDir, { recursive: true, force: true });
    }
  } finally {
    rmSync(migDir, { recursive: true, force: true });
  }

  // 2) Cordis 4 throwing ctx.sessionPersistence getter, schedule rollback session cleanup + original error preservation, reactive skill toggle
  const dir = mkdtempSync(join(tmpdir(), 'autopilot-hardening-'));
  let failRemoteCreate = false;
  let failUpdateAfterCreate = false;
  let failRollbackDelete = false;
  const deletedSessions: string[] = [];
  const scheduleService: DshScheduleService = {
    catalog: async () => [],
    remoteCreate: async (req) => {
      if (failRemoteCreate) throw new Error('schedule rejected by host');
      return {
        id: 'sched-rb-1',
        kind: 'every',
        everySeconds: 60,
        title: String(req.title),
        prompt: String(req.prompt),
        status: 'active',
        scheduledAt: '2026-12-05T09:00:00Z',
        target: req.target as NativeSchedule['target'],
      };
    },
    remoteEdit: async () => {
      if (failRollbackDelete) throw new Error('cleanup delete also failed');
      return { id: 'sched-rb-1', status: 'ended' };
    },
  };
  const { ctx, agents, services, disposeFiber } = createFakeDshContext({ scheduleService });
  services.set('sessionPersistence', {
    stat: async (sid: string) => (sid === 'autopilot-master' ? { id: sid } : undefined),
  });
  Object.defineProperty(ctx, 'sessionPersistence', {
    configurable: true,
    get() {
      throw new Error('Cordis 4: un-injected service property "sessionPersistence"');
    },
  });
  ctx.sessionController.delete = async ({ sessionId }) => {
    deletedSessions.push(sessionId);
    agents.delete(sessionId);
  };
  const registeredSkills: string[] = [];
  ctx.skills!.register = (skill) => {
    registeredSkills.push(skill.name);
    return () => {
      const idx = registeredSkills.indexOf(skill.name);
      if (idx >= 0) registeredSkills.splice(idx, 1);
    };
  };
  ctx.inject = (_deps, cb) => {
    cb(ctx);
  };

  const app = createAutopilot(ctx, { stateDir: dir, heartbeatMinutes: 60 });
  const server = createServer((req, res) => void app.bridge.handleHttp(req, res));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + (server.address() as { port: number }).port + '/api/autopilot';
  try {
    // 2a) Cordis 4 throwing ctx.sessionPersistence must not fail bootstrap
    const bootRes = await fetch(`${base}/bootstrap`);
    assert.equal(bootRes.status, 200);
    const boot = (await bootRes.json()) as { masterReady: boolean };
    assert.equal(boot.masterReady, true);

    // 2b) Reactive ctx.skills registration follows memorySkillEnabled in PATCH /settings
    assert.deepEqual(registeredSkills, ['autopilot-memory']);
    assert.equal(
      (await fetch(`${base}/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memorySkillEnabled: false }),
      })).status,
      200,
    );
    assert.deepEqual(registeredSkills, []);
    assert.equal(
      (await fetch(`${base}/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memorySkillEnabled: true }),
      })).status,
      200,
    );
    assert.deepEqual(registeredSkills, ['autopilot-memory']);

    // 2c) Rollback cleans up orphan session when remoteCreate fails
    failRemoteCreate = true;
    const res1 = await fetch(`${base}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '孤儿会话清理测试',
        startMode: 'later',
        schedule: { mode: 'recurring', timing: { kind: 'every', every_seconds: 60 } },
      }),
    });
    assert.equal(res1.status, 500);
    assert.equal((await res1.json()).error, 'schedule rejected by host');
    assert.equal(app.store.listTasks().length, 0);
    assert.equal(deletedSessions.length, 1, 'orphan worker session must be cleaned up on rollback');

    // 2d) Original error is preserved even if rollback schedule deletion throws
    failRemoteCreate = false;
    failRollbackDelete = true;
    const origUpdate = app.router.updateTaskFields.bind(app.router);
    app.router.updateTaskFields = async (...args) => {
      if (failUpdateAfterCreate) throw new Error('original bind persistence error');
      return origUpdate(...args);
    };
    failUpdateAfterCreate = true;
    const res2 = await fetch(`${base}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '回滚错误保留测试',
        startMode: 'later',
        schedule: { mode: 'recurring', timing: { kind: 'every', every_seconds: 60 } },
      }),
    });
    assert.equal(res2.status, 500);
    assert.equal((await res2.json()).error, 'original bind persistence error');
    assert.equal(app.store.listTasks().length, 0);
    assert.equal(deletedSessions.length, 2);
  } finally {
    disposeFiber();
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
  assert.deepEqual(registeredSkills, []);
});

test('missing Git defers migration and a failed approval can be retried once', () => {
  const dir = mkdtempSync(join(tmpdir(), 'autopilot-git-retry-'));
  const legacy = join(dir, 'memory', 'candidates.json');
  try {
    mkdirSync(join(dir, 'memory'));
    writeFileSync(legacy, '{"candidates":[]}');
    const store = new AutopilotStore(dir);
    const originalPath = process.env.PATH!;
    try {
      process.env.PATH = dir;
      const memory = new MemoryManager(store);
      assert.equal(memory.ensureWorkspaceScaffold([{ cwd: dir, openTasks: [] }]).committed, false);
      assert.ok(existsSync(legacy));
    } finally {
      process.env.PATH = originalPath;
    }
    const memory = new MemoryManager(store);
    assert.equal(existsSync(legacy), false);
    const path = 'long_term/global/user_profile.md';
    const original = memory.readMarkdownFile(path)!.content;
    const card = memory.createProposal({ suggestedTarget: path, sourceSession: 'test', content: 'retry once' });
    const lock = join(dir, 'long_term/.git/index.lock');
    writeFileSync(lock, '');
    assert.throws(() => memory.approveProposal(card.candidateId));
    assert.equal(memory.readMarkdownFile(path)!.content, original);
    rmSync(lock);
    memory.approveProposal(card.candidateId);
    assert.equal(memory.readMarkdownFile(path)!.content.match(/retry once/g)?.length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('0-token workspace scaffold, RRULE parsing, automation adopt/history/clear, and perf guards', async () => {
  const sampleBase = {
    id: 's-sample',
    title: 'Sample',
    prompt: 'Do thing',
    scheduledAt: '2026-12-05T04:00:00Z',
    status: 'active' as const,
    target: { kind: 'new', create: {} } as ScheduleTarget,
  };
  const weekdaysOnly = 'DTSTART;TZID=UTC:20261204T090000\nRRULE:FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR';
  const draft = scheduleToFormDraft({ ...sampleBase, kind: 'rrule', rrule: weekdaysOnly });
  assert.equal(draft.frequency, 'rrule');
  assert.equal(buildScheduleTimingPayload(draft).timing.rrule, weekdaysOnly);
  const monthly = { ...defaultScheduleFormDraft(), frequency: 'monthly' as const, date: '2027-02-12', monthDay: 31 };
  assert.match(String(buildScheduleTimingPayload(monthly).timing.rrule), /:20270331T/);
  const ny = { date: '2026-07-01', time: '09:00', timeZone: 'America/New_York' };
  assert.equal(zonedReminderIso(ny), '2026-07-01T13:00:00.000Z');
  assert.equal(zonedReminderIso({ ...ny, date: '2026-11-01', time: '01:30' }), '2026-11-01T05:30:00.000Z');
  assert.throws(() => zonedReminderIso({ ...ny, date: '2026-03-08', time: '02:30' }), /不存在/);
  // 1) RRULE parsing & relative time formatting
  assert.equal(
    formatScheduleRule({
      ...sampleBase,
      kind: 'rrule',
      rrule: 'DTSTART;TZID=Asia/Shanghai:20261205T120000\nRRULE:FREQ=DAILY;COUNT=1',
    }),
    '仅一次',
  );
  assert.equal(
    isOneShotSchedule({
      ...sampleBase,
      kind: 'rrule',
      rrule: 'DTSTART;TZID=Asia/Shanghai:20261205T120000\nRRULE:FREQ=DAILY;COUNT=1',
    }),
    true,
  );
  assert.equal(
    formatScheduleRule({
      ...sampleBase,
      kind: 'rrule',
      rrule: 'DTSTART;TZID=Asia/Shanghai:20261205T093000\nRRULE:FREQ=WEEKLY;BYDAY=MO,WE',
    }),
    '每周一、三 09:30',
  );
  assert.equal(
    formatScheduleRule({
      ...sampleBase,
      kind: 'rrule',
      rrule: 'DTSTART;TZID=Asia/Shanghai:20261205T080000\nRRULE:FREQ=MONTHLY;BYMONTHDAY=15',
    }),
    '每月 15 日 08:00',
  );
  assert.equal(
    formatScheduleRule({
      ...sampleBase,
      kind: 'rrule',
      rrule: 'RRULE:FREQ=HOURLY;INTERVAL=2',
    }),
    '每 2 小时',
  );
  assert.match(
    formatRelativeScheduleTime('2026-12-05T04:00:00Z', new Date('2026-12-05T02:00:00Z').getTime()),
    /2小时后/,
  );

  // 2) Full HTTP + router + tool integration for 0-token scaffold, automation fusion, and perf guards
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-v06-'));
  const wsA = join(dir, 'ws-alpha');
  const wsB = join(dir, 'ws-beta');
  mkdirSync(wsA, { recursive: true });
  mkdirSync(wsB, { recursive: true });

  const nativeItems: NativeSchedule[] = [
    {
      id: 'sched-reuse',
      title: '每日巡检',
      prompt: '检查线上指标',
      kind: 'rrule',
      rrule: 'DTSTART;TZID=Asia/Shanghai:20261205T090000\nRRULE:FREQ=DAILY',
      scheduledAt: '2026-12-05T01:00:00Z',
      status: 'active',
      target: { kind: 'new_once', sessionId: 'pending-sess', create: { cwd: wsA } },
      updatedAt: 'rev-1',
    },
    {
      id: 'sched-ended',
      title: '已完成提醒',
      prompt: '历史提醒',
      kind: 'at',
      scheduledAt: '2026-12-01T00:00:00Z',
      status: 'ended',
      target: { kind: 'new', create: { cwd: wsB } },
      updatedAt: 'rev-2',
    },
  ];
  let inactiveCleared = 0;

  const scheduleService: DshScheduleService = {
    catalog: async () => nativeItems.map((item) => ({ ...item })),
    remoteCreate: async (input) => {
      const created: NativeSchedule = {
        id: `sched-created-${nativeItems.length + 1}`,
        title: String(input.title || '新建'),
        prompt: String(input.prompt || ''),
        kind: 'every',
        everySeconds: 86400,
        scheduledAt: '2026-12-05T04:00:00Z',
        status: 'active',
        target: input.target as ScheduleTarget,
        updatedAt: 'rev-new',
      };
      nativeItems.push(created);
      return created;
    },
    remoteEdit: async (input) => {
      const idx = nativeItems.findIndex((i) => i.id === input.id);
      assert.ok(idx >= 0, `schedule not found: ${input.id}`);
      if (input.delete) {
        nativeItems.splice(idx, 1);
        return { deleted: true };
      }
      const next = { ...nativeItems[idx]!, ...(input.patch as Partial<NativeSchedule>), updatedAt: 'rev-edited' } as NativeSchedule;
      nativeItems[idx] = next;
      return next;
    },
    run: async () => ({ triggered: true }),
    remoteHistory: async (input) => ({
      id: input.id,
      records: [
        {
          id: 'h-1',
          scheduledAt: '2026-12-05T01:00:00Z',
          deliveredAt: '2026-12-05T01:00:02Z',
          status: 'delivered',
          targetSessionId: 'hist-sess-1',
        },
      ],
      earlierRecordsUnavailable: false,
      earlierRecordsPruned: false,
    }),
    deleteInactive: async () => {
      inactiveCleared += 1;
      for (let i = nativeItems.length - 1; i >= 0; i--) {
        if (nativeItems[i]!.status === 'ended') nativeItems.splice(i, 1);
      }
      return { deleted: 1 };
    },
  };

  const { ctx, agents, emit, disposeFiber } = createFakeDshContext({ scheduleService });
  ctx.workspaceRegistry!.list = () => [
    { id: 'ws:alpha', path: wsA, title: 'Alpha' },
    { id: 'ws:beta', path: wsB, title: 'Beta' },
  ];

  const app = createAutopilot(ctx, { stateDir: dir, defaultCwd: wsA, heartbeatMinutes: 60 });
  const server = createServer((req, res) => void app.bridge.handleHttp(req, res));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const base = `http://127.0.0.1:${addr.port}/api/autopilot`;

  try {
    // 2a) 0-Token bootstrap creates 4 global + 4 per-workspace .md files in a single Git commit, zero LLM tokens
    const bootRes = await fetch(`${base}/bootstrap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ generateMissingProfiles: false, ensureMaster: true }),
    });
    assert.equal(bootRes.status, 200);
    const boot = await bootRes.json();
    assert.equal(boot.masterReady, true);
    assert.equal(boot.workspaces.length, 2);
    for (const ws of boot.workspaces) {
      assert.equal(ws.boardReady, true);
      assert.equal(ws.scratchpadReady, true);
      assert.equal(ws.rulesReady, true);
      assert.equal(ws.profileFileReady, true);
      assert.equal(ws.profileReady, false, 'template placeholder must NOT count as filled profile');
    }

    // Placeholder templates must NOT be injected into Master or Worker system prompts (0 extra tokens)
    const masterAgent = agents.get('autopilot-master')!;
    assert.ok(masterAgent);
    const masterPromptText = [...masterAgent.sections.values()].map((fn) => fn()).join('\n');
    assert.doesNotMatch(masterPromptText, /autopilot:template/, 'placeholder template marker must not leak into prompt');
    assert.doesNotMatch(masterPromptText, /尚未由 AI 或用户填充/, 'unfilled profile template must not consume Master tokens');

    // Long-term Git working tree must be clean after 0-token scaffold
    const auditAfterBoot = await app.memory.dual.auditLongTermDirtyStateAsync();
    assert.equal(auditAfterBoot.clean, true, '0-token scaffold must auto-commit long_term templates cleanly');

    // Writing real content into profile.md strips template placeholder and flips profileReady=true
    const alphaProfilePath = boot.workspaces[0].profileRelPath as string;
    const putRes = await fetch(`${base}/memory/file`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: alphaProfilePath, content: '# Alpha 画像\n\n核心 TypeScript 服务。' }),
    });
    assert.equal(putRes.status, 200);
    const bootAfterEdit = await (await fetch(`${base}/bootstrap`)).json();
    assert.equal(bootAfterEdit.workspaces[0].profileReady, true);
    assert.equal(bootAfterEdit.workspaces[1].profileReady, false);

    // 2b) Lazy Git history: ?includeGit=0 omits gitHistory; /memory/git/history loads it on demand
    const memNoGit = await (await fetch(`${base}/memory/files?includeGit=0`)).json();
    assert.deepEqual(memNoGit.gitHistory, []);
    const gitHist = await (await fetch(`${base}/memory/git/history?limit=10`)).json();
    assert.ok(Array.isArray(gitHist.gitHistory) && gitHist.gitHistory.length >= 1);

    // 2c) Automation routes: delivery history, adopt into Kanban, clear ended
    const histRes = await (await fetch(`${base}/schedules/sched-reuse/history?limit=10`)).json();
    assert.equal(histRes.history.id, 'sched-reuse');
    assert.equal(histRes.history.records.length, 1);
    assert.equal(histRes.history.records[0].targetSessionId, 'hist-sess-1');

    const adoptRes = await fetch(`${base}/schedules/sched-reuse/adopt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(adoptRes.status, 201);
    const { task: adoptedTask } = await adoptRes.json();
    assert.equal(adoptedTask.schedule?.scheduleId, 'sched-reuse');
    const rebound = nativeItems.find((i) => i.id === 'sched-reuse')!;
    const retarget = await fetch(`${base}/schedules/sched-reuse`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patch: { target: { kind: 'new', create: {} } } }),
    });
    assert.equal(retarget.status, 409);
    assert.deepEqual(rebound.target, { kind: 'session', sessionId: adoptedTask.sessionId });

    const clearRes = await fetch(`${base}/schedules/inactive`, { method: 'DELETE' });
    assert.equal(clearRes.status, 200);
    assert.equal(inactiveCleared, 1);
    assert.equal(nativeItems.some((i) => i.id === 'sched-ended'), false);

    // 2d) Master tool autopilot_task_create supports schedule binding atomically
    const createTool = masterAgent.tools.get('autopilot_task_create')!;
    assert.ok(createTool);
    const toolOut = await createTool.execute(
      {
        title: '每日依赖审计',
        prompt: '运行 npm audit 并汇总高危漏洞',
        cwd: wsB,
        schedule: { mode: 'recurring', summary: '每天 09:00', timing: { kind: 'every', every_seconds: 86400 } },
      },
      {} as never,
    );
    const toolText = typeof toolOut === 'string' ? toolOut : JSON.stringify(toolOut);
    assert.match(toolText, /sched-created-/);
    assert.ok(app.store.listTasks().some((t) => t.title === '每日依赖审计' && t.schedule?.scheduleId));

    // 2e) Performance guards: /snapshot must NOT call master.session.snapshotEvents(), and unmanaged agent/status must NOT broadcast SSE
    let snapshotEventsCalls = 0;
    Object.defineProperty(masterAgent, 'session', {
      configurable: true,
      value: {
        snapshotEvents: () => {
          snapshotEventsCalls += 1;
          return masterAgent.events;
        },
      },
    });
    const snapRes = await fetch(`${base}/snapshot`);
    assert.equal(snapRes.status, 200);
    assert.equal(snapshotEventsCalls, 0, '/snapshot must use O(1) getMasterTelemetrySummary without calling snapshotEvents()');

    // Unmanaged session status event must NOT trigger SSE broadcast
    const sseChunks: string[] = [];
    const sseController = new AbortController();
    const ssePromise = fetch(`${base}/events`, { signal: sseController.signal }).then(async (res) => {
      const reader = res.body!.getReader();
      const dec = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        sseChunks.push(dec.decode(value));
      }
    }).catch(() => {});
    await new Promise((r) => setTimeout(r, 40));
    const beforeCount = sseChunks.length;
    emit('agent/status', { agent: { id: 'unrelated-native-chat-999' }, status: 'running' });
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(sseChunks.length, beforeCount, 'unmanaged session agent/status must not broadcast SSE');
    emit('agent/status', { agent: agents.get(adoptedTask.sessionId), status: 'running' });
    await new Promise((r) => setTimeout(r, 40));
    assert.ok(sseChunks.length > beforeCount, 'managed worker session agent/status must broadcast SSE');
    sseController.abort();
    await ssePromise;
  } finally {
    disposeFiber();
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('workspace profile hints, multi-schedule workspace isolation, proposal cooldown/dedup, and unmanaged session direct messaging', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-v061-'));
  let nowMs = Date.parse('2026-12-05T10:00:00.000Z');
  const { ctx, agents, disposeFiber } = createFakeDshContext();

  // Register multiple distinct workspaces (code repo + life/personal workspace)
  ctx.workspaceRegistry.list = () => [
    { id: 'ws:code', path: '/tmp/repo-code', title: 'RepoCode' },
    { id: 'ws:life', path: '/tmp/life-admin', title: 'LifeAdmin' },
  ];

  // Create a native unmanaged DSH session (NOT in tasks.json, NOT decorated by autopilot)
  await ctx.sessionController.create({ sessionId: 'native-chat-42', workspaceId: 'ws:code' });
  const nativeAgent = agents.get('native-chat-42')!;
  nativeAgent.title = '排查支付回调';
  (nativeAgent as { cwd?: string }).cwd = '/tmp/repo-code';
  nativeAgent.events.push(
    { type: 'user/message', seq: 0, text: '先看一下 webhook 签名校验' },
    { type: 'assistant/message', seq: 1, text: '已定位到 timestamp 偏差超过 5 分钟。' },
  );

  // Also simulate a persisted-but-unloaded unmanaged session returned by sessionController.list
  const persistedUnmanaged = {
    id: 'native-persisted-77',
    title: '周末旅行规划',
    cwd: '/tmp/life-admin',
    status: 'idle',
  };
  (ctx.sessionController as { list?: () => unknown[] }).list = () => [persistedUnmanaged];

  const app = createAutopilot(ctx, {
    stateDir: dir,
    defaultCwd: '/tmp/repo-code',
    heartbeatMinutes: 60,
    now: () => new Date(nowMs),
  });

  const server = createServer((req, res) => {
    void app.bridge.handleHttp(req, res);
  });

  try {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}/api/autopilot`;

    // 1) Workspace profile hints & prompt discipline for independent per-item workspace matching
    const wsCodeKey = projectKeyForCwd('/tmp/repo-code');
    const wsLifeKey = projectKeyForCwd('/tmp/life-admin');
    app.memory.writeMarkdownFile(
      `long_term/workspaces/${wsCodeKey}/profile.md`,
      '# RepoCode\n\n## 项目定位\n后端支付网关与订单结算微服务。\n',
    );
    app.memory.writeMarkdownFile(
      `long_term/workspaces/${wsLifeKey}/profile.md`,
      '# LifeAdmin\n\n## 项目定位\n个人日程、差旅安排与生活提醒。\n',
    );

    const master = (await app.router.ensureMaster()) as FakeAgent;
    const compiled = app.router.compileMasterContext();
    assert.match(compiled.staticPrefix, /多任务\/多日程隔离铁律/);
    assert.match(compiled.staticPrefix, /严禁惯性沿用上一条任务的 `cwd`/);
    assert.match(compiled.staticPrefix, /autopilot_task_send\(\{ sessionId, text \}\)/);

    assert.match(compiled.dynamicDashboard, /定位：后端支付网关与订单结算微服务/);
    assert.match(compiled.dynamicDashboard, /定位：个人日程、差旅安排与生活提醒/);
    assert.match(compiled.dynamicDashboard, /未接管的现有会话/);
    assert.match(compiled.dynamicDashboard, /native-chat-42/);
    assert.match(compiled.dynamicDashboard, /排查支付回调/);

    // Fuzzy workspace title resolution in autopilot_task_create routes cleanly to the right workspace
    const createTool = master.tools.get('autopilot_task_create')!;
    const lifeTask = (await createTool.execute(
      { title: '订机票提醒', prompt: '提醒用户明天订去上海的机票', cwd: 'LifeAdmin', startMode: 'later' },
      {},
    )) as { task: { id: string; cwd: string } };
    assert.equal(lifeTask.task.cwd, '/tmp/life-admin');

    // Focus Slot workspace list includes profileHint + unmanagedSessions
    const wsTool = master.tools.get('autopilot_workspace_list')!;
    const wsOut = (await wsTool.execute({}, {})) as {
      workspaces: Array<{ path: string; profileHint?: string; unmanagedSessions?: Array<{ sessionId: string }> }>;
    };
    const codeWs = wsOut.workspaces.find((w) => w.path === '/tmp/repo-code')!;
    const lifeWs = wsOut.workspaces.find((w) => w.path === '/tmp/life-admin')!;
    assert.match(codeWs.profileHint ?? '', /支付网关/);
    assert.ok(codeWs.unmanagedSessions?.some((s) => s.sessionId === 'native-chat-42'));
    assert.ok(lifeWs.unmanagedSessions?.some((s) => s.sessionId === 'native-persisted-77'));

    // 2) Direct messaging & reading of unmanaged sessions WITHOUT taking them over
    const listTool = master.tools.get('autopilot_task_list')!;
    const listOut = (await listTool.execute({}, {})) as {
      tasks: unknown[];
      unmanagedSessions: Array<{ sessionId: string; managed: false }>;
    };
    assert.ok(listOut.unmanagedSessions.some((s) => s.sessionId === 'native-chat-42'));
    assert.ok(listOut.unmanagedSessions.some((s) => s.sessionId === 'native-persisted-77'));

    const readTool = master.tools.get('autopilot_task_read')!;
    const unmanagedTail = (await readTool.execute({ sessionId: 'native-chat-42', limit: 4 }, {})) as {
      managed: boolean;
      sessionId: string;
      turns: Array<{ role: string; text: string }>;
    };
    assert.equal(unmanagedTail.managed, false);
    assert.equal(unmanagedTail.sessionId, 'native-chat-42');
    assert.equal(unmanagedTail.turns.length, 2);

    const sendTool = master.tools.get('autopilot_task_send')!;
    const sentDirect = (await sendTool.execute(
      { sessionId: 'native-chat-42', text: '顺便把签名容差改成 3 分钟' },
      {},
    )) as { sent: boolean; managed: boolean; sessionId: string; title?: string; cwd?: string };
    assert.equal(sentDirect.sent, true);
    assert.equal(sentDirect.managed, false);
    assert.equal(sentDirect.sessionId, 'native-chat-42');
    assert.equal(sentDirect.title, '排查支付回调');
    assert.equal(sentDirect.cwd, '/tmp/repo-code');
    assert.equal(nativeAgent.prompts.length, 1);
    assert.match(nativeAgent.prompts[0]!.text, /签名容差改成 3 分钟/);

    // Also works when LLM passes unmanaged sessionId in taskId field by mistake
    const sentFallback = (await sendTool.execute(
      { taskId: 'native-chat-42', text: '再补跑一遍单测' },
      {},
    )) as { sent: boolean; managed: boolean; sessionId: string };
    assert.equal(sentFallback.sent, true);
    assert.equal(sentFallback.managed, false);
    assert.equal(nativeAgent.prompts.length, 2);

    // Unmanaged session MUST remain undecorated and absent from tasks.json
    assert.equal(app.store.getTaskBySession('native-chat-42'), undefined);
    assert.equal(nativeAgent.sections.size, 0);
    assert.equal(nativeAgent.tools.size, 0);

    // Refuses sending into internal master/triage sessions and non-existent sessions
    await assert.rejects(() => sendTool.execute({ sessionId: 'autopilot-master', text: 'loop' }, {}), /internal/i);
    await assert.rejects(() => sendTool.execute({ sessionId: 'missing-session-999', text: 'hi' }, {}), /not found/i);

    // HTTP /sessions routes for unmanaged sessions
    const sessionsRes = await fetch(`${base}/sessions`);
    assert.equal(sessionsRes.status, 200);
    const sessionsJson = (await sessionsRes.json()) as { unmanaged: Array<{ sessionId: string }> };
    assert.ok(sessionsJson.unmanaged.some((s) => s.sessionId === 'native-chat-42'));

    const httpReplyRes = await fetch(`${base}/sessions/native-chat-42/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'HTTP 直发未接管会话测试' }),
    });
    assert.equal(httpReplyRes.status, 200);
    assert.equal(nativeAgent.prompts.length, 3);

    const httpTailRes = await fetch(`${base}/sessions/native-chat-42/tail?limit=5`);
    assert.equal(httpTailRes.status, 200);
    const httpTailJson = (await httpTailRes.json()) as { managed: boolean; turns: unknown[] };
    assert.equal(httpTailJson.managed, false);
    assert.ok(httpTailJson.turns.length >= 4);

    // 3) Memory proposal anti-spam: cooldown, near-duplicate collapsing, already-in-long-term, previously-rejected, and exemptions
    const proposeTool = master.tools.get('autopilot_memory_propose')!;

    // First proposal succeeds
    const p1 = (await proposeTool.execute(
      {
        content: '周报统一使用紧凑的 Markdown 三列表格输出。',
        suggestedTarget: 'long_term/global/user_profile.md',
        evidence: '用户明确要求以后周报统一用三列表格。',
      },
      {},
    )) as { queuedInCandidates: boolean; deduplicated?: boolean; card?: { candidateId: string } };
    assert.equal(p1.queuedInCandidates, true);
    assert.equal(p1.deduplicated, false);

    // Immediate near-duplicate is collapsed instead of creating a second card
    const pDup = (await proposeTool.execute(
      {
        content: '周报统一使用紧凑的 Markdown 三列表格输出！',
        suggestedTarget: 'long_term/global/user_profile.md',
      },
      {},
    )) as { queuedInCandidates: boolean; deduplicated?: boolean };
    assert.equal(pDup.queuedInCandidates, true);
    assert.equal(pDup.deduplicated, true);
    assert.equal(app.memory.listProposals('pending').length, 1);

    // Immediate second distinct proposal from same session is throttled by default 10-hour cooldown
    nowMs += 9 * 60 * 60_000; // +9h (still within 10h cooldown)
    const pThrottled = (await proposeTool.execute(
      {
        content: '代码审查优先关注并发锁与边界回滚逻辑。',
        suggestedTarget: 'long_term/global/user_profile.md',
      },
      {},
    )) as { queuedInCandidates: boolean; throttled?: boolean; retryAfterSeconds?: number };
    assert.equal(pThrottled.queuedInCandidates, false);
    assert.equal(pThrottled.throttled, true);
    assert.ok((pThrottled.retryAfterSeconds ?? 0) >= 3500);
    assert.equal(app.memory.listProposals('pending').length, 1);

    // After 10h cooldown expires (+1h more), distinct proposal succeeds
    nowMs += 60 * 60_000;
    const p2 = (await proposeTool.execute(
      {
        content: '代码审查优先关注并发锁与边界回滚逻辑。',
        suggestedTarget: 'long_term/global/user_profile.md',
      },
      {},
    )) as { queuedInCandidates: boolean; card?: { candidateId: string } };
    assert.equal(p2.queuedInCandidates, true);
    assert.equal(app.memory.listProposals('pending').length, 2);

    // Reject p2, advance past 10h cooldown, and verify re-proposing the rejected rule is skipped
    app.memory.rejectProposal(p2.card!.candidateId);
    nowMs += 11 * 60 * 60_000;
    const pRejectedAgain = (await proposeTool.execute(
      {
        content: '代码审查优先关注并发锁与边界回滚逻辑。',
        suggestedTarget: 'long_term/global/user_profile.md',
      },
      {},
    )) as { queuedInCandidates: boolean; skipped?: string };
    assert.equal(pRejectedAgain.queuedInCandidates, false);
    assert.equal(pRejectedAgain.skipped, 'previously_rejected');

    // Already present in target long_term file is skipped
    const pAlready = (await proposeTool.execute(
      {
        content: '后端支付网关与订单结算微服务。',
        suggestedTarget: `long_term/workspaces/${wsCodeKey}/profile.md`,
      },
      {},
    )) as { queuedInCandidates: boolean; skipped?: string };
    assert.equal(pAlready.queuedInCandidates, false);
    assert.equal(pAlready.skipped, 'already_in_long_term');

    // Explicit workspace profile.md new_file proposal is exempt from cooldown
    const pProfile = (await proposeTool.execute(
      {
        content: '# RepoCode\n\n## 项目定位\n更新版画像内容。',
        suggestedTarget: `long_term/workspaces/${wsCodeKey}/profile.md`,
        action: 'new_file',
      },
      {},
    )) as { queuedInCandidates: boolean };
    assert.equal(pProfile.queuedInCandidates, true);

    // Setting memoryProposalCooldownMinutes to 0 disables throttling
    app.store.updateSettings({ memoryProposalCooldownMinutes: 0 });
    const pNoCooldown1 = (await proposeTool.execute(
      { content: '独立测试规则甲：关闭冷却后立即允许提交。', suggestedTarget: 'long_term/global/user_profile.md' },
      {},
    )) as { queuedInCandidates: boolean };
    const pNoCooldown2 = (await proposeTool.execute(
      { content: '独立测试规则乙：关闭冷却后连续提交也放行。', suggestedTarget: 'long_term/global/user_profile.md' },
      {},
    )) as { queuedInCandidates: boolean };
    assert.equal(pNoCooldown1.queuedInCandidates, true);
    assert.equal(pNoCooldown2.queuedInCandidates, true);

    // 4) adoptNativeSchedule inherits target session's real cwd instead of blindly using defaultCwd
    const nativeLifeAgent = await ctx.sessionController.create({ sessionId: 'native-life-9', workspaceId: 'ws:life' });
    void nativeLifeAgent;
    const lifeSessionAgent = agents.get('native-life-9')!;
    (lifeSessionAgent as { cwd?: string }).cwd = '/tmp/life-admin';
    const fakeScheduleSvc: DshScheduleService = {
      catalog: async () => [
        {
          id: 'sched-life-session',
          title: '每月水电费提醒',
          prompt: '提醒缴纳水电费',
          kind: 'daily',
          time: '09:00:00',
          timeZone: 'Asia/Shanghai',
          scheduledAt: '2026-12-06T01:00:00.000Z',
          status: 'active',
          target: { kind: 'session', sessionId: 'native-life-9' },
        },
      ],
      remoteCreate: async () => { throw new Error('unused'); },
      remoteEdit: async () => ({}),
    };
    const adoptedLife = await app.router.adoptNativeSchedule('sched-life-session', fakeScheduleSvc);
    assert.equal(adoptedLife.cwd, '/tmp/life-admin');
  } finally {
    disposeFiber();
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('DSH 0.3.0-rc.4 host contracts (H1–H9): modelController, sessionController.list, SessionPersistenceSnapshot, sessionTitle/header.cwd, compaction/prune, archiveSession, peer auth, frozen Worker prompt, disjoint TokenUsage', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-030-'));
  let nowMs = Date.parse('2026-12-26T09:00:00.000Z');
  const { ctx, agents, createdWorkspaces, services, emit, disposeFiber } = createFakeDshContext();

  // H1: Remove legacy sessionController.modelCatalog and mount 0.3.0-rc.4 modelController service
  delete (ctx.sessionController as { modelCatalog?: unknown }).modelCatalog;
  services.set('modelController', {
    catalog: async () => ({
      default: { provider: 'deepseek-v3', model: 'deepseek-chat' },
      routableProviders: ['deepseek-v3'],
      groups: [
        {
          id: 'deepseek-v3',
          name: 'DeepSeek v3',
          models: [
            { id: 'deepseek-chat', name: 'DeepSeek Chat' },
            { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner' },
          ],
        },
      ],
      failures: [],
    }),
  });

  // H2: 0.3.0-rc.4 sessionController.list(request, signal) -> { items: SessionSummary[] } with projections.values.title + origin
  const listCalls: Array<{ request: unknown; hadSignal: boolean }> = [];
  ctx.sessionController.list = async (request, signal) => {
    listCalls.push({ request, hadSignal: signal instanceof AbortSignal });
    return {
      items: [
        {
          sessionId: 'native-030-summary',
          cwd: '/tmp/proj-a',
          running: true,
          projections: { values: { title: 'Projected Summary Title' } },
        },
        {
          sessionId: 'subagent-030-hidden',
          cwd: '/tmp/proj-a',
          origin: 'subagent',
          projections: { values: { title: 'Delegated Subagent' } },
        },
        {
          sessionId: 'side-030-hidden',
          cwd: '/tmp/proj-a',
          origin: 'side',
          projections: { values: { title: 'Side Chat' } },
        },
      ],
    };
  };

  // H3: 0.3.0-rc.4 sessionPersistence.list() -> SessionPersistenceSnapshot[] ({ header: { id, cwd, origin } })
  services.set('sessionPersistence', {
    stat: async () => undefined,
    list: async () => [
      { header: { id: 'persisted-030-snap', cwd: '/tmp/proj-b', origin: 'user' }, revision: 3 },
      { header: { id: 'persisted-030-subagent', cwd: '/tmp/proj-b', origin: 'subagent' }, revision: 1 },
      { header: { id: 'autopilot-consolidate-abc', cwd: dir, origin: 'user' }, revision: 1 },
    ],
  });

  // H4: 0.3.0-rc.4 live Agent has no top-level title/cwd/workspaceId; uses session.header + sessionTitle service
  const sessionTitleMap = new WeakMap<object, { title: string }>();
  services.set('sessionTitle', {
    get: (session: unknown) => (session && typeof session === 'object' ? sessionTitleMap.get(session) : undefined),
  });

  const make030Agent = (id: string, cwd: string, title: string, origin?: string): DshAgent => {
    const events: DshSessionEvent[] = [
      {
        type: 'user/message',
        seq: 1,
        data: { role: 'user', content: [{ type: 'text', text: '检查 0.3.0 兼容' }], source: { kind: 'user' } },
      },
      {
        type: 'user/message',
        seq: 2,
        data: { role: 'user', content: [{ type: 'text', text: 'runtime context ignored' }], source: { kind: 'runtime-context' } },
      },
      {
        type: 'assistant/message',
        seq: 3,
        data: { turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: '已检查完毕。' }] } },
      },
    ];
    const session = {
      header: { id, cwd, ...(origin ? { origin } : {}) },
      snapshotEvents: () => events,
    };
    sessionTitleMap.set(session, { title });
    return {
      id,
      status: 'idle',
      session,
      ctx: {
        systemPrompt: { section: () => () => {} },
        tools: { register: () => () => {}, restrict: () => () => {} },
      },
    };
  };

  const live030Primary = make030Agent('live-030-primary', '/tmp/proj-c', 'Live 0.3.0 Primary');
  const live030Subagent = make030Agent('live-030-subagent', '/tmp/proj-c', 'Hidden Live Subagent', 'subagent');
  const live030Side = make030Agent('live-030-side', '/tmp/proj-c', 'Hidden Live Side', 'side');
  agents.set(live030Primary.id, live030Primary as unknown as FakeAgent);
  agents.set(live030Subagent.id, live030Subagent as unknown as FakeAgent);
  agents.set(live030Side.id, live030Side as unknown as FakeAgent);

  // H6: 0.3.0-rc.4 workspaceRegistry.archiveSession & sessionController.create({ sessionId, cwd }) without delete/archive/dispose
  const archivedCalls: Array<{ sessionId: string; options?: { stopActivity?: boolean } }> = [];
  const createPayloads: Array<{ sessionId: string; workspaceId?: string; cwd?: string }> = [];
  delete (ctx.sessionController as { delete?: unknown }).delete;
  delete (ctx.sessionController as { archive?: unknown }).archive;
  delete (ctx.sessionController as { dispose?: unknown }).dispose;
  ctx.workspaceRegistry.archiveSession = async (sessionId, options) => {
    archivedCalls.push({ sessionId, options });
    const found = agents.get(sessionId);
    if (found) {
      agents.delete(sessionId);
      emit('agent/disposed', { agent: found });
    }
  };
  const origCreate = ctx.sessionController.create;
  ctx.sessionController.create = async (opts) => {
    createPayloads.push({ sessionId: opts.sessionId, workspaceId: opts.workspaceId, cwd: opts.cwd });
    return origCreate(opts);
  };

  // H7: Connection mock to verify peer-based admission skips redundant admit() and rejects non-owners
  let admitCallCount = 0;
  let admitResponse: { rejection?: number; peer?: DshPeerScope } = { peer: { id: 'p-owner', principal: { kind: 'owner' } } };
  services.set('connection', {
    admit: () => {
      admitCallCount += 1;
      return admitResponse;
    },
  });

  const app = createAutopilot(ctx, {
    stateDir: dir,
    defaultCwd: '/tmp/proj-a',
    heartbeatMinutes: 60,
    now: () => new Date(nowMs),
  });

  let injectedPeer: DshPeerScope | undefined;
  const server = createServer((req, res) => {
    void app.bridge.handleHttp(req, res, injectedPeer);
  });

  try {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}/api/autopilot`;

    // H1: /catalog and resolveModelSpec read ctx.modelController.catalog()
    const resolvedModel = await app.router.resolveModelSpec('deepseek-reasoner');
    assert.deepEqual(resolvedModel, { provider: 'deepseek-v3', model: 'deepseek-reasoner' });

    injectedPeer = { id: 'peer-owner-1', principal: { kind: 'owner' } };
    admitCallCount = 0;
    const catalogRes = await fetch(`${base}/catalog`);
    assert.equal(catalogRes.status, 200);
    assert.equal(admitCallCount, 0, 'when webServer supplies admitted peer, bridge must skip redundant connection.admit()');
    const catalogBody = (await catalogRes.json()) as { models?: { default?: { provider?: string } } };
    assert.equal(catalogBody.models?.default?.provider, 'deepseek-v3');

    // H7: Non-owner peer (e.g. LiveShare viewer) rejected with 403 both via webServer peer and connection.admit()
    injectedPeer = { id: 'peer-viewer-1', principal: { kind: 'viewer' } };
    const viewerRes = await fetch(`${base}/snapshot`);
    assert.equal(viewerRes.status, 403);
    assert.equal(admitCallCount, 0);

    injectedPeer = undefined;
    admitResponse = { peer: { id: 'peer-viewer-2', principal: { kind: 'viewer' } } };
    const admitViewerRes = await fetch(`${base}/snapshot`);
    assert.equal(admitViewerRes.status, 403);
    assert.equal(admitCallCount, 1);

    // Direct unit check on checkRequestTrust
    const fakeReq = { headers: { host: '127.0.0.1:3000' } } as unknown as Parameters<typeof checkRequestTrust>[0];
    assert.equal(checkRequestTrust(fakeReq, undefined, { principal: { kind: 'owner' } }), undefined);
    assert.equal(checkRequestTrust(fakeReq, undefined, { principal: { kind: 'viewer' } }), 403);

    // H2 + H3 + H4: Unmanaged session discovery, metadata extraction, and subagent/side filtering
    const liveUnmanaged = app.router.listUnmanagedSessions();
    assert.deepEqual(
      liveUnmanaged.map((s) => ({ id: s.sessionId, title: s.title, cwd: s.cwd })),
      [{ id: 'live-030-primary', title: 'Live 0.3.0 Primary', cwd: '/tmp/proj-c' }],
    );

    const allUnmanaged = await app.router.listAllUnmanagedSessions();
    assert.equal(listCalls.length, 1);
    assert.equal(listCalls[0]?.hadSignal, true, 'sessionController.list must receive an AbortSignal');
    assert.deepEqual(
      allUnmanaged.map((s) => ({ id: s.sessionId, title: s.title, cwd: s.cwd, status: s.status })),
      [
        { id: 'live-030-primary', title: 'Live 0.3.0 Primary', cwd: '/tmp/proj-c', status: 'idle' },
        { id: 'native-030-summary', title: 'Projected Summary Title', cwd: '/tmp/proj-a', status: 'running' },
        { id: 'persisted-030-snap', title: undefined, cwd: '/tmp/proj-b', status: 'idle' },
      ],
    );

    const tail = await app.router.readSessionTail('live-030-primary', 5);
    assert.equal(tail.managed, false);
    assert.equal(tail.title, 'Live 0.3.0 Primary');
    assert.equal(tail.cwd, '/tmp/proj-c');
    assert.equal(tail.turns.length, 2, 'runtime-context user/message must remain excluded');

    // H4: adoptNativeSchedule inherits cwd from session.header.cwd
    const scheduleSvc030: DshScheduleService = {
      catalog: async () => [
        {
          id: 'sched-030-header-cwd',
          title: '0.3.0 Header CWD Schedule',
          prompt: '巡检',
          kind: 'daily',
          time: '08:00:00',
          timeZone: 'Asia/Shanghai',
          scheduledAt: '2026-12-27T00:00:00.000Z',
          status: 'active',
          target: { kind: 'session', sessionId: 'live-030-primary' },
        },
      ],
      remoteCreate: async () => { throw new Error('unused'); },
      remoteEdit: async () => ({}),
    };
    const adopted030 = await app.router.adoptNativeSchedule('sched-030-header-cwd', scheduleSvc030);
    assert.equal(adopted030.cwd, '/tmp/proj-c');

    // H5 + H8: compaction/prune & compaction/start & errored compaction/end must NOT unfreeze Master or Worker prompts
    const master = (await app.router.ensureMaster()) as FakeAgent;
    assert.equal(master.sectionOrders.get('dsh-autopilot'), 910);
    const frozenMaster1 = master.sections.get('dsh-autopilot')!();

    app.memory.writeMarkdownFile('long_term/global/user_profile.md', '# Profile\n\n- 0.3.0 compaction prune test\n');
    master.events.push(
      { type: 'compaction/prune', seq: 10, data: { shadowedSeqs: [1], shadowedTokenCount: 500 } },
      { type: 'compaction/start', seq: 11, data: { compactionId: 'cmp-fail', turn: 1 } },
      { type: 'compaction/end', seq: 12, data: { compactionId: 'cmp-fail', turn: 1, error: 'timeout' } },
    );
    assert.equal(master.sections.get('dsh-autopilot')!(), frozenMaster1, 'compaction/prune & failed compaction must keep Master prompt byte-frozen');
    const syncAfterPrune = app.router.syncMasterContext();
    assert.notEqual(syncAfterPrune.reason, 'compaction-reset');

    // Full 0.3.0-rc.4 compaction triplet (start + summary + end sharing compactionId) counts as 1 reset and refreshes Master prompt
    master.events.push(
      { type: 'compaction/start', seq: 13, data: { compactionId: 'cmp-ok-1', turn: 2 } },
      { type: 'compaction/summary', seq: 14, data: { compactionId: 'cmp-ok-1', summary: [{ type: 'text', text: 'summary' }] } },
      { type: 'compaction/end', seq: 15, data: { compactionId: 'cmp-ok-1', turn: 2 } },
    );
    const frozenMaster2 = master.sections.get('dsh-autopilot')!();
    assert.notEqual(frozenMaster2, frozenMaster1);
    assert.match(frozenMaster2, /0\.3\.0 compaction prune test/);

    // H8: Worker prompt stays byte-frozen across mutable task edits + compaction/prune, refreshes on true compaction
    const workerTask = await app.router.createTask({
      title: 'Worker Freeze Test',
      prompt: '初始任务描述',
      cwd: '/tmp/proj-a',
    });
    const worker = agents.get(workerTask.sessionId)!;
    assert.equal(worker.sectionOrders.get('dsh-autopilot'), 910);
    const frozenWorker1 = worker.sections.get('dsh-autopilot')!();
    app.store.updateTask(
      workerTask.id,
      { title: 'Renamed Mid-Turn', description: 'Updated Mid-Turn Description', summary: 'Progress update' },
      new Date(nowMs + 1000).toISOString(),
    );
    worker.events.push({ type: 'compaction/prune', seq: 20, data: { shadowedSeqs: [1], shadowedTokenCount: 200 } });
    assert.equal(worker.sections.get('dsh-autopilot')!(), frozenWorker1, 'Worker prompt must remain byte-frozen across mid-turn updates and compaction/prune');

    worker.events.push({ type: 'compaction/summary', seq: 21, data: { compactionId: 'cmp-worker-ok' } });
    const frozenWorker2 = worker.sections.get('dsh-autopilot')!();
    assert.notEqual(frozenWorker2, frozenWorker1);
    assert.match(frozenWorker2, /Renamed Mid-Turn/);
    assert.match(frozenWorker2, /Updated Mid-Turn Description/);

    // H6: Ephemeral triage session uses { sessionId, cwd } (no workspace attachment) and cleans up via workspaceRegistry.archiveSession
    const wsCountBeforeTriage = createdWorkspaces.length;
    app.inbox.enqueue({
      dedupeKey: 'triage-030-archive',
      kind: 'external',
      title: 'Quiet ping',
      body: 'Routine status check',
    });
    await app.router.drainInbox();
    const triageCreate = createPayloads.find((p) => p.sessionId.startsWith('autopilot-triage-'));
    assert.ok(triageCreate, 'triage session should have been created');
    assert.equal(triageCreate.workspaceId, undefined, 'ephemeral triage session should omit workspaceId on 0.3.x');
    assert.equal(triageCreate.cwd, dir);
    assert.equal(createdWorkspaces.length, wsCountBeforeTriage, 'ephemeral triage session must not create a workspace entry');

    const triageAgent = agents.get(triageCreate.sessionId)!;
    await triageAgent.tools.get('autopilot_triage_verdict')!.execute({ verdict: 'NO_ACTION', summary: 'ignore' }, {});
    triageAgent.status = 'idle';
    emit('agent/status', { agent: triageAgent, status: 'idle' });
    await new Promise((r) => setTimeout(r, 25));
    assert.ok(
      archivedCalls.some((c) => c.sessionId === triageCreate.sessionId && c.options?.stopActivity === true),
      'cleanupTriageSession must archive ephemeral session via workspaceRegistry.archiveSession({ stopActivity: true })',
    );

    // H9: Disjoint DSH 0.3.0-rc.4 TokenUsage (inputTokens >= cacheReadTokens + cacheWriteTokens) is NOT double-subtracted
    const diag = extractSessionDiagnostics(
      [
        { type: 'compaction/prune', seq: 1, data: { shadowedSeqs: [0], shadowedTokenCount: 100 } },
        { type: 'compaction/start', seq: 2, data: { compactionId: 'c-diag', turn: 1 } },
        { type: 'compaction/summary', seq: 3, data: { compactionId: 'c-diag', summary: [{ type: 'text', text: 'ok' }] } },
        { type: 'compaction/end', seq: 4, data: { compactionId: 'c-diag', turn: 1 } },
        {
          type: 'assistant/message',
          seq: 5,
          time: nowMs,
          data: {
            turn: 1,
            step: 1,
            usage: {
              inputTokens: 3000,
              outputTokens: 120,
              totalTokens: 4620,
              cacheReadTokens: 1000,
              cacheWriteTokens: 500,
            },
            message: { id: 'm-030-disjoint', role: 'assistant', content: [{ type: 'text', text: 'ok' }] },
          },
        },
      ],
      new Date(nowMs).toISOString(),
    );
    assert.equal(diag.compactionEventsObserved, 1, 'triplet counts as 1 compaction and prune counts as 0');
    assert.equal(diag.totalCacheHitTokens, 1000);
    assert.equal(diag.totalCacheMissTokens, 3500, 'disjoint inputTokens (3000) + cacheWriteTokens (500) = 3500');
    assert.equal(diag.totalInputTokens, 4500, 'total input = cacheRead (1000) + uncached (3000) + cacheWrite (500)');
    assert.equal(diag.totalOutputTokens, 120);
  } finally {
    disposeFiber();
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
