import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { apply, createAutopilot, inject, name as pluginName } from '../src/index.ts';
import { buildAutopilotTools, toLosslessJsonValue } from '../src/tools.ts';
import type { DshContext, Task } from '../src/types.ts';

function createStrictCordis4Context(): {
  ctx: DshContext;
  effectCallbacks: Array<() => void>;
  onDisposeCalled: () => boolean;
} {
  const effectCallbacks: Array<() => void> = [];
  let disposeEventRegistered = false;
  const ctx: DshContext = {
    effect(fn) {
      const cleanup = fn();
      if (typeof cleanup === 'function') effectCallbacks.push(cleanup);
      return () => {};
    },
    on(event) {
      if (event === 'dispose') {
        disposeEventRegistered = true;
        throw new Error('Cordis 4 does not emit a dispose event; use ctx.effect()');
      }
      return () => {};
    },
    workspaceRegistry: {
      async create() {
        return { id: 'ws-1' };
      },
      list() {
        return [];
      },
    },
    agents: {
      list() {
        return [];
      },
      get() {
        return undefined;
      },
    },
    sessionController: {
      async resolveAgent() {
        return { error: { code: 'NOT_FOUND' } };
      },
      async create() {
        return {};
      },
      async rename() {
        return {};
      },
      async prompt() {
        return {};
      },
    },
  };
  return { ctx, effectCallbacks, onDisposeCalled: () => disposeEventRegistered };
}

test('Cordis 4 plugin entry exports required inject services and registers teardown via ctx.effect (never ctx.on("dispose"))', () => {
  assert.equal(pluginName, 'dsh-autopilot');
  assert.deepEqual([...inject], ['agents', 'sessionController', 'workspaceRegistry']);

  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-inv-'));
  try {
    const { ctx, effectCallbacks, onDisposeCalled } = createStrictCordis4Context();
    apply(ctx, { stateDir: dir, heartbeatMinutes: 60 });
    assert.equal(onDisposeCalled(), false);
    assert.ok(effectCallbacks.length >= 2, 'createAutopilot and apply must register ctx.effect cleanups');
    for (const cleanup of effectCallbacks.reverse()) cleanup();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Role-scoped tool matrix enforces autopilot_* naming, output contracts, 4-tool memory convergence, and role isolation', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-tools-inv-'));
  const { ctx, effectCallbacks } = createStrictCordis4Context();
  const app = createAutopilot(ctx, { stateDir: dir, heartbeatMinutes: 60 });
  const sampleTask: Task = {
    id: 'task-inv-1',
    title: 'Invariant sample task',
    status: 'active',
    sessionId: 'autopilot-task-inv-1',
    cwd: '/tmp/ws-inv',
    summary: '',
    createdAt: '2026-12-06T00:00:00.000Z',
    updatedAt: '2026-12-06T00:00:00.000Z',
  };

  try {
    const FORBIDDEN_LEGACY_TOOLS = new Set([
      'autopilot_memory_search',
      'autopilot_memory_save',
      'autopilot_memory_read',
    ]);
    const CONVERGED_MEMORY_TOOLS = new Set([
      'autopilot_context_sync',
      'autopilot_memory_find',
      'autopilot_runtime_write',
      'autopilot_memory_propose',
    ]);

    const roles: Array<'master' | 'worker' | 'triage' | 'distill' | 'consolidate'> = [
      'master',
      'worker',
      'triage',
      'distill',
      'consolidate',
    ];

    const byRole = new Map<string, string[]>();
    for (const role of roles) {
      const specs = buildAutopilotTools({
        role,
        task: role === 'worker' ? sampleTask : undefined,
        triageSessionId: role === 'triage' ? 'autopilot-triage-1' : undefined,
        store: app.store,
        router: app.router,
        memory: app.memory,
        now: () => new Date('2026-12-06T00:00:00.000Z'),
        fetchImpl: fetch,
      });
      const names = specs.map((s) => s.name);
      byRole.set(role, names);

      for (const spec of specs) {
        assert.match(spec.name, /^autopilot_[a-z0-9_]+$/, `Tool name ${spec.name} must use autopilot_* prefix`);
        assert.ok(!FORBIDDEN_LEGACY_TOOLS.has(spec.name), `Legacy tool ${spec.name} must stay removed`);
        assert.ok(spec.output && typeof spec.output.schema === 'object', `Tool ${spec.name} must define output.schema`);
        assert.equal(typeof spec.output.render, 'function', `Tool ${spec.name} must define output.render`);
        if (spec.name.includes('memory') || spec.name.includes('runtime') || spec.name.includes('context_sync')) {
          assert.ok(CONVERGED_MEMORY_TOOLS.has(spec.name), `Unexpected memory/sync tool ${spec.name}`);
        }
      }
    }

    // Triage is strictly read-only + verdict
    assert.deepEqual(
      new Set(byRole.get('triage')),
      new Set([
        'autopilot_triage_verdict',
        'autopilot_task_list',
        'autopilot_workspace_list',
        'autopilot_task_read',
        'autopilot_memory_find',
      ]),
    );
    // Distill & consolidate can ONLY find + propose (never direct runtime write or task mutation)
    for (const r of ['distill', 'consolidate']) {
      assert.deepEqual(new Set(byRole.get(r)), new Set(['autopilot_memory_find', 'autopilot_memory_propose']));
    }
    // Master exposes all 4 converged memory/sync tools; Worker exposes 3 + autopilot_report
    for (const tool of CONVERGED_MEMORY_TOOLS) {
      assert.ok(byRole.get('master')?.includes(tool), `Master must include ${tool}`);
    }
    assert.ok(byRole.get('worker')?.includes('autopilot_report'));
    assert.ok(!byRole.get('worker')?.includes('autopilot_context_sync'));
  } finally {
    for (const cleanup of effectCallbacks.reverse()) cleanup();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('toLosslessJsonValue strips undefined keys and rejects NaN, Infinity, cycles, and non-plain instances', () => {
  const cleaned = toLosslessJsonValue({
    ok: true,
    optional: undefined,
    nested: { a: 1, drop: undefined, list: [1, 'x', null, { k: 'v', gone: undefined }] },
  }) as Record<string, unknown>;
  assert.equal('optional' in cleaned, false);
  assert.deepEqual(cleaned, {
    ok: true,
    nested: { a: 1, list: [1, 'x', null, { k: 'v' }] },
  });

  assert.throws(() => toLosslessJsonValue({ bad: Number.NaN }), /Non-finite/);
  assert.throws(() => toLosslessJsonValue({ bad: Number.POSITIVE_INFINITY }), /Non-finite/);
  assert.throws(() => toLosslessJsonValue({ bad: new Date() }), /Non-plain instance/);
  const cyclic: Record<string, unknown> = {};
  cyclic.self = cyclic;
  assert.throws(() => toLosslessJsonValue(cyclic), /Circular reference/);
});

test('Persisted tasks.json never stores transient running status and SKILL.md references every bundled template', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-persist-inv-'));
  const { ctx, effectCallbacks } = createStrictCordis4Context();
  const app = createAutopilot(ctx, { stateDir: dir, heartbeatMinutes: 60 });
  try {
    app.store.saveTask({
      id: 'task-p1',
      title: 'Persisted check',
      status: 'active',
      sessionId: 'autopilot-task-p1',
      cwd: '/tmp/p1',
      summary: '',
      createdAt: '2026-12-06T00:00:00.000Z',
      updatedAt: '2026-12-06T00:00:00.000Z',
      running: true,
      column: 'running',
    } as unknown as Task);
    const parsed = JSON.parse(readFileSync(join(dir, 'tasks.json'), 'utf8')) as {
      tasks: Array<Record<string, unknown>>;
    };
    assert.equal(parsed.tasks.length, 1);
    assert.ok(
      parsed.tasks.every((t) => t.status !== 'running' && !('running' in t) && !('column' in t)),
      'tasks.json must never persist running status or transient projection fields',
    );
  } finally {
    for (const cleanup of effectCallbacks.reverse()) cleanup();
    rmSync(dir, { recursive: true, force: true });
  }

  const skillDir = join(process.cwd(), 'skills', 'autopilot-memory');
  const skillMd = readFileSync(join(skillDir, 'SKILL.md'), 'utf8');
  const templates = readdirSync(join(skillDir, 'templates')).filter((f) => f.endsWith('.md')).sort();
  for (const tpl of templates) {
    assert.ok(
      skillMd.includes(`templates/${tpl}`),
      `skills/autopilot-memory/SKILL.md must reference bundled template templates/${tpl}`,
    );
  }
});
