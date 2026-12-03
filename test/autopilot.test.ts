import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  createAutopilot,
  inject,
  isQuietTime,
  MEMORY_SOFT_PRIOR_DISCLAIMER,
  type DshAgent,
  type DshContext,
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
  tools: Map<string, DshToolSpec>;
}

function createFakeDshContext(options?: {
  connectionAdmit?: (req: unknown) => { rejection?: number } | undefined;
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
            return () => {
              sections.delete(opts.name);
            };
          },
        },
        tools: {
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

    // Distilled memories land ONLY in candidates.json (never directly in formal memory).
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

    // Verify demoting a formal memory back into candidates.json works seamlessly.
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
    let currentTime = new Date('2026-12-01T23:30:00+08:00');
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
      nextNudgeAt: '2026-12-01T22:00:00+08:00',
    });

    const snoozed = await app.router.createTask({
      title: '明天提醒我看训练曲线',
      prompt: '检查 loss',
      startMode: 'later',
      nextNudgeAt: '2026-12-02T09:00:00+08:00',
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
    currentTime = new Date('2026-12-02T09:00:00+08:00');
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
  const schedules: Array<Record<string, unknown>> = [];
  let rejectAuth = false;

  const scheduleService: DshScheduleService = {
    catalog: async () => schedules,
    remoteCreate: async (req) => {
      const entry = {
        id: `sched-${schedules.length + 1}`,
        status: 'active',
        ...req,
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

  const { ctx, services } = createFakeDshContext({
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
  const schedules: Array<Record<string, unknown>> = [];
  const scheduleService: DshScheduleService = {
    catalog: async () => schedules,
    remoteCreate: async (req) => {
      const entry = { id: `sched-bind-${schedules.length + 1}`, scheduledAt: '2026-12-04T09:00:00+08:00', ...req };
      schedules.push(entry);
      return entry;
    },
    remoteEdit: async () => ({ ok: true }),
  };

  const { ctx, agents } = createFakeDshContext({ scheduleService });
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
  let currentTime = new Date('2026-12-03T23:30:00+08:00');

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
      nextNudgeAt: '2026-12-03T23:15:00+08:00',
    });

    // 2) Auto-wake worker snooze due at 23:20 is held during quietHours, wakes at 09:00
    const autoWakeTask = await app.router.createTask({
      title: '到点自动拉起子会话',
      prompt: '重新检查构建结果',
      startMode: 'later',
      nextNudgeAt: '2026-12-03T23:20:00+08:00',
      snoozeAction: 'wake_worker',
    });

    // 3) One-shot follow-up task + busy running worker task
    const oneShotTask = await app.router.createTask({
      title: '一次性跟进任务',
      prompt: '检查进度',
      nextNudgeAt: '2026-12-03T22:00:00+08:00',
    });
    const busyTask = await app.router.createTask({
      title: '正在运行的忙碌任务',
      prompt: '跑长耗时实验',
      nextNudgeAt: '2026-12-03T22:00:00+08:00',
    });
    agents.get(busyTask.sessionId)!.status = 'running';

    // Quiet hours tick (23:30)
    const quietResult = await app.heartbeat.tick();
    assert.equal(quietResult.skipped, 'quiet-hours');
    assert.deepEqual(quietResult.wokenSnoozedIds, [quietSnooze.id]);
    assert.equal(app.router.getTaskView(quietSnooze.id)!.column, 'needs_you');
    assert.equal(app.router.getTaskView(autoWakeTask.id)!.column, 'later');

    // Morning tick (09:00) via HTTP POST /api/autopilot/heartbeat/nudge
    currentTime = new Date('2026-12-04T09:00:00+08:00');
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
    currentTime = new Date('2026-12-04T14:00:00+08:00');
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
    const searchBody = (await searchRes.json()) as { hits: Array<{ path: string; snippet: string }> };
    assert.ok(searchBody.hits.some((h) => h.path === 'long_term/workspaces/dev_agent/knowledge/caching.md'));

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
    const origWriteMd = app.memory.dual.writeMarkdownFile.bind(app.memory.dual);
    app.memory.dual.writeMarkdownFile = (relPath, content, commitMsg) => {
      if (relPath.endsWith('/board.md')) boardWrites.push(content);
      return origWriteMd(relPath, content, commitMsg);
    };
    plainWorker.status = 'idle';
    emit('agent/status', { agent: plainWorker, status: 'idle' });
    app.memory.dual.writeMarkdownFile = origWriteMd;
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

    // Explicit opt-out (`enabledSkills: []`) removes bundled skill injection for new tasks and Master live preview
    app.store.updateSettings({ enabledSkills: [] });
    assert.deepEqual(app.store.readSettings().enabledSkills, []);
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
