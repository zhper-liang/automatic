import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { act, createElement, type ComponentType } from 'react';
import { create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import {
  buildRecurringTimingPayload,
  collectNativePendingSessions,
  computeSnoozeIso,
  countNeedsYouTotal,
  filterTasksForBoard,
  filterNativeSchedules,
  projectNativeSchedules,
  formatTaskStatusLabel,
  HIDDEN_MASTER_ROW_ATTR,
  HIDDEN_MASTER_WS_ATTR,
  hideMasterSidebarRow,
  type SidebarElementLike,
} from '../src/client/components/helpers.ts';
import type { TaskView } from '../src/client/types.ts';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');

test('lib/client.js wraps window.__ModuleLoader__.load cleanly and registers DSH UI slots', () => {
  const code = readFileSync(join(rootDir, 'lib/client.js'), 'utf8');
  let registeredModule: { id: string; factory: (req: (id: string) => unknown) => Record<string, unknown> } | undefined;

  const prevWindow = (globalThis as { window?: unknown }).window;
  const stubReact = {
    memo: (comp: unknown) => comp,
    useSyncExternalStore: (_sub: unknown, getSnap: () => unknown) => getSnap(),
    useState: (init: unknown) => [typeof init === 'function' ? (init as () => unknown)() : init, () => {}],
    useEffect: (_fn: () => void) => {},
    useMemo: (fn: () => unknown) => fn(),
    useCallback: (fn: unknown) => fn,
    useRef: (init: unknown) => ({ current: init }),
    useId: () => 'stub-id',
  };
  const stubJsx = {
    Fragment: Symbol('Fragment'),
    jsx: (type: unknown, props: unknown) => ({ type, props }),
    jsxs: (type: unknown, props: unknown) => ({ type, props }),
  };

  try {
    const fetchedUrls: string[] = [];
    const fakeFetch = async (url: string) => {
      fetchedUrls.push(String(url));
      return { ok: true, status: 200, text: async () => '{}' };
    };
    const fakeWindow = {
      __ModuleLoader__: {
        load(mod: { id: string; factory: (req: (id: string) => unknown) => Record<string, unknown> }) {
          registeredModule = mod;
        },
      },
      fetch: fakeFetch,
      Headers,
      setTimeout,
      clearTimeout,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    vm.runInNewContext(code, {
      window: fakeWindow,
      globalThis: fakeWindow,
      fetch: fakeFetch,
      Headers,
      console,
      setTimeout,
      clearTimeout,
    });

    const packageName = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8')).name as string;
    const bundleYml = readFileSync(join(rootDir, 'cordis.bundle.yml'), 'utf8');
    assert.ok(registeredModule, 'window.__ModuleLoader__.load should be called');
    assert.equal(registeredModule.id, packageName);
    assert.ok(
      bundleYml.includes(`name: "${packageName}"`) || bundleYml.includes(`name: ${packageName}`),
      'cordis.bundle.yml must mount the exact package.json name',
    );

    const requestedExternals: string[] = [];
    const exports = registeredModule.factory((specifier) => {
      requestedExternals.push(specifier);
      if (specifier === 'react') return stubReact;
      if (specifier === 'react/jsx-runtime') return stubJsx;
      throw new Error(`Unexpected external require: ${specifier}`);
    });

    assert.deepEqual([...new Set(requestedExternals)].sort(), ['react', 'react/jsx-runtime']);
    assert.equal(exports.name, 'dsh-autopilot');
    assert.deepEqual([...(exports.inject as string[])], ['slots', 'locale']);
    assert.equal(typeof exports.apply, 'function');

    // Mount apply(fakeCtx) and verify all expected slots & tab registrations
    const slots = new Map<
      string,
      Array<{ options: Record<string, unknown>; component: (props?: unknown) => unknown; disposed: boolean }>
    >();
    const rightTabs: Array<{ id: string; kind: string }> = [];
    const cleanups: Array<() => void> = [];
    const selectedPanels: Array<string | null> = [];
    const openedSessions: string[] = [];
    const registeredLocales: Array<{ lang: string; messages: Record<string, Record<string, string>> }> = [];

    const fakeClientCtx = {
      effect(exec: () => (() => void) | void) {
        const cleanup = exec();
        if (typeof cleanup === 'function') cleanups.push(cleanup);
        return () => cleanup?.();
      },
      locale: {
        register: (lang: string, messages: Record<string, Record<string, string>>) => {
          registeredLocales.push({ lang, messages });
          return () => {};
        },
        bind: () => (k: string) => k,
      },
      layout: {
        selectPanel: (id: string | null) => {
          selectedPanels.push(id);
        },
      },
      uiWorkspace: {
        openSession: (sid: string) => {
          openedSessions.push(sid);
        },
      },
      slots: {
        inject(slotName: string, factory: () => () => void) {
          const dispose = factory();
          cleanups.push(dispose);
          return dispose;
        },
        register(options: { name: string } & Record<string, unknown>, component: (props?: unknown) => unknown) {
          const entry = { options, component, disposed: false };
          const list = slots.get(options.name) ?? [];
          list.push(entry);
          slots.set(options.name, list);
          return () => {
            entry.disposed = true;
          };
        },
      },
      sidebarRightTabs: {
        register(def: { id: string; kind: string }) {
          rightTabs.push(def);
          return () => {};
        },
      },
      sidebarRight: {
        openTab: () => {},
      },
      inject(deps: readonly string[], cb: (ctx: unknown) => void) {
        if (deps.includes('sidebarRightTabs') || deps.includes('layout') || deps.includes('uiWorkspace')) {
          cb(fakeClientCtx);
        }
        return () => {};
      },
    };

    (exports.apply as (ctx: unknown) => void)(fakeClientCtx);

    // Startup must ONLY fetch lightweight /snapshot (never eagerly trigger /catalog, /memory/files, or /schedules)
    assert.deepEqual(fetchedUrls, ['/api/autopilot/snapshot']);

    const settingsSlot = slots.get('settings.section')?.[0];
    assert.ok(settingsSlot);
    assert.equal(settingsSlot.options.id, 'autopilot');
    assert.equal(settingsSlot.options.order, 50);
    assert.equal((settingsSlot.options.label as () => string)(), 'settingsNav');
    assert.equal(slots.get('settings.section.icon')?.[0]?.options.id, 'autopilot');
    const mainSlots = slots.get('main') ?? [];
    assert.ok(mainSlots.some((s) => s.options.key === 'autopilot'));
    const masterMainSlot = mainSlots.find((s) => s.options.key === 'autopilot-master');
    assert.ok(masterMainSlot, 'main slot should register autopilot-master session launcher');

    const panelSlots = slots.get('sidebar.panellist') ?? [];
    const masterPanel = panelSlots.find((s) => s.options.id === 'autopilot-master');
    const boardPanel = panelSlots.find((s) => s.options.id === 'autopilot');
    assert.ok(masterPanel, 'sidebar.panellist should register 总管助理 (autopilot-master)');
    assert.ok(boardPanel, 'sidebar.panellist should register 看板 (autopilot)');
    assert.equal(masterPanel.options.order, -101);
    assert.equal(boardPanel.options.order, -100);
    const zhBundle = registeredLocales.find((entry) => entry.lang === 'autopilot');
    assert.equal(zhBundle?.messages?.zh?.panel, '看板（自动化任务）');

    // Invoking MasterSessionLauncher triggers layout.selectPanel(null) + uiWorkspace.openSession('autopilot-master')
    const prevEffect = stubReact.useEffect;
    stubReact.useEffect = (fn: () => void) => {
      fn();
    };
    try {
      const rendered = masterMainSlot.component({}) as { type?: (props: unknown) => unknown; props?: unknown };
      if (typeof rendered?.type === 'function') {
        rendered.type(rendered.props);
      }
    } finally {
      stubReact.useEffect = prevEffect;
    }
    assert.deepEqual(selectedPanels, [null]);
    assert.deepEqual(openedSessions, ['autopilot-master']);

    assert.equal(slots.get('sidebar.session.row.leading')?.[0]?.options.id, 'autopilot-row-dot');
    assert.equal(slots.get('shell.overlay')?.[0]?.options.id, 'autopilot-overlay');
    assert.equal(slots.get('sidebar.right.pane.tab')?.[0]?.options.key, 'dsh-autopilot-dock');
    assert.equal(slots.get('sidebar.right.pane.tab.title')?.[0]?.options.key, 'dsh-autopilot-dock');
    assert.equal(slots.get('conversation.session.header.utilities')?.[0]?.options.id, 'autopilot-dock-toggle');
    assert.equal(rightTabs.length, 1);
    assert.equal(rightTabs[0]!.kind, 'autopilot-kanban');

    for (const cleanup of cleanups.reverse()) cleanup();
    assert.equal(slots.get('main')?.[0]?.disposed, true);
  } finally {
    if (prevWindow !== undefined) (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('client helpers aggregate native pendingInteraction sessions and compute snooze times', () => {
  const baseTask: TaskView = {
    id: 't1',
    title: '任务1',
    sessionId: 'autopilot-task-t1',
    cwd: '/tmp/a',
    status: 'waiting_user',
    summary: 'summary',
    createdAt: '2026-12-03T00:00:00Z',
    updatedAt: '2026-12-03T00:00:00Z',
    running: false,
    column: 'needs_you',
  };

  const statusMap = new Map([
    ['autopilot-task-t1', { running: false, pendingInteraction: { key: 'k1', kind: 'approval', sessionId: 'autopilot-task-t1' } }],
    ['native-1', { running: true, pendingInteraction: { key: 'k2', kind: 'approval', sessionId: 'native-1' } }],
    ['native-2', { running: false, pendingInteraction: undefined }],
  ]);

  const sessionList = {
    byId: {
      'native-1': { id: 'native-1', displayTitle: '重构登录页', cwd: '/tmp/pidot' },
    },
  };

  const nativePending = collectNativePendingSessions(statusMap, sessionList, [baseTask]);
  assert.equal(nativePending.length, 1);
  assert.equal(nativePending[0]!.sessionId, 'native-1');
  assert.equal(nativePending[0]!.title, '重构登录页');
  assert.equal(countNeedsYouTotal([baseTask], nativePending), 2);

  const now = new Date('2026-12-03T10:00:00');
  const twoHours = new Date(computeSnoozeIso('2h', now));
  assert.equal(twoHours.getTime() - now.getTime(), 2 * 60 * 60 * 1000);
});

test('native schedule projection resolves workspaces, searchable timing and deliverable sessions', () => {
  const common = { title: '备份', prompt: '检查日志', scheduledAt: '2026-12-04T09:00:00Z',
    status: 'active' as const, kind: 'every' as const, everySeconds: 90 };
  const rows = projectNativeSchedules({
    tasks: [], masterSessionId: 'master', defaultCwd: '/default',
    nativeSchedules: [
      { ...common, id: 'reuse', target: { kind: 'session', sessionId: 'live' }, executionActive: true },
      { ...common, id: 'reserved', target: { kind: 'new_once', sessionId: 'future', create: { cwd: '/reserved' } } },
      { ...common, id: 'fresh', target: { kind: 'new', create: {} },
        lastDelivery: { targetSessionId: 'delivered', deliveredAt: common.scheduledAt, scheduledAt: common.scheduledAt } },
    ],
  }, { byId: { live: { id: 'live', cwd: '/current' } } });
  assert.deepEqual(rows.map(({ cwd, sessionId }) => [cwd, sessionId]),
    [['/current', 'live'], ['/reserved', undefined], ['/default', 'delivered']]);
  assert.equal(filterNativeSchedules(rows, 'all', '每 90 秒').length, 3);
  assert.deepEqual(filterNativeSchedules(rows, '/reserved', '日志').map(({ item }) => item.id), ['reserved']);
  assert.deepEqual(filterNativeSchedules(rows, '/current', 'nomatch'), []);
});

test('Phase 3 client helpers: BoardSwitcher workspace/search filtering, recurring payload builder, triage labels, and SchedulesTab removal', () => {
  const triageTask: TaskView = {
    id: 't-triage',
    title: '构思新记忆索引',
    description: '支持 .md 文件树在线编辑',
    sessionId: 'autopilot-task-triage',
    cwd: '/code/dsh-autopilot',
    status: 'triage',
    summary: '粗略想法',
    createdAt: '2026-12-03T00:00:00Z',
    updatedAt: '2026-12-03T00:00:00Z',
    running: false,
    column: 'triage',
  };
  const recurTask: TaskView = {
    id: 't-recur',
    title: '每日巡检训练日志',
    sessionId: 'autopilot-task-recur',
    cwd: '/code/rag-exp',
    status: 'paused',
    summary: '检查 GPU 曲线',
    schedule: { mode: 'recurring', summary: '每天 09:00', nextRunAt: '2026-12-04T09:00:00+08:00' },
    createdAt: '2026-12-03T00:00:00Z',
    updatedAt: '2026-12-03T00:00:00Z',
    running: false,
    column: 'later',
  };

  assert.equal(formatTaskStatusLabel(triageTask), '待完善');
  assert.equal(formatTaskStatusLabel(recurTask), '每天 09:00');
  assert.equal(
    formatTaskStatusLabel({ ...recurTask, schedule: { ...recurTask.schedule!, paused: true } }),
    '周期已暂停',
  );

  // BoardSwitcher workspace filtering + search across description & schedule summary
  assert.equal(filterTasksForBoard([triageTask, recurTask], '/code/dsh-autopilot', '').length, 1);
  assert.equal(filterTasksForBoard([triageTask, recurTask], 'all', '.md 文件树').length, 1);
  assert.equal(filterTasksForBoard([triageTask, recurTask], 'all', '每天 09:00').length, 1);

  // Recurring schedule payload builder
  const daily = buildRecurringTimingPayload({
    kind: 'daily',
    clockTime: '08:30',
    weekdays: [1, 3, 5],
    intervalMinutes: 60,
    cronExpr: '',
    timeZone: 'Asia/Shanghai',
  });
  assert.equal(daily.summary, '每天 08:30');
  assert.deepEqual(daily.timing, { kind: 'daily', daily: { time: '08:30:00', time_zone: 'Asia/Shanghai' } });

  const weekly = buildRecurringTimingPayload({
    kind: 'weekly',
    clockTime: '16:00',
    weekdays: [5],
    intervalMinutes: 60,
    cronExpr: '',
    timeZone: 'Asia/Shanghai',
  });
  assert.equal(weekly.summary, '每周五 16:00');

  // Verify standalone SchedulesTab is removed and sidebar splits into 总管助理 (-101) + 看板 (-100)
  assert.equal(existsSync(join(rootDir, 'src/client/components/SchedulesTab.tsx')), false);
  const clientEntrySrc = readFileSync(join(rootDir, 'src/client/index.tsx'), 'utf8');
  assert.match(clientEntrySrc, /order:\s*-101/);
  assert.match(clientEntrySrc, /order:\s*-100/);

  // Verify hideMasterSidebarRow hides master row + dedicated ~/.dsh/autopilot workspace group,
  // but never hides a user's real workspace or a group containing other visible sessions.
  const makeFakeEl = (tagName: string, text: string, attrs: Record<string, string> = {}): SidebarElementLike => {
    const map = new Map(Object.entries(attrs));
    const el: SidebarElementLike & { _children: SidebarElementLike[] } = {
      tagName,
      textContent: text,
      parentElement: null,
      _children: [],
      get children() {
        return this._children;
      },
      getAttribute: (k) => map.get(k) ?? null,
      setAttribute: (k, v) => {
        map.set(k, v);
      },
      removeAttribute: (k) => {
        map.delete(k);
      },
      closest(sel: string) {
        let cur: SidebarElementLike | null = el;
        while (cur) {
          if (sel.includes('li') && cur.tagName === 'LI') return cur;
          cur = cur.parentElement;
        }
        return null;
      },
    };
    return el;
  };
  const append = (parent: SidebarElementLike, child: SidebarElementLike) => {
    (parent as SidebarElementLike & { _children: SidebarElementLike[] })._children.push(child);
    child.parentElement = parent;
  };

  // Case 1: Dedicated ~/.dsh/autopilot workspace with ONLY master session -> hides BOTH row and workspace group
  const wsGroup = makeFakeEl('SECTION', 'autopilot 总管助理 (Autopilot)');
  const list = makeFakeEl('UL', '总管助理 (Autopilot)');
  const masterRow = makeFakeEl('LI', '总管助理 (Autopilot)');
  const anchor = makeFakeEl('SPAN', '');
  append(wsGroup, list);
  append(list, masterRow);
  append(masterRow, anchor);

  const cleanup1 = hideMasterSidebarRow(anchor, '/home/alice/.dsh/autopilot');
  assert.equal(masterRow.getAttribute(HIDDEN_MASTER_ROW_ATTR), 'true');
  assert.equal(wsGroup.getAttribute(HIDDEN_MASTER_WS_ATTR), 'true');

  // Case 1b: An ephemeral triage row mounted & unmounted inside ~/.dsh/autopilot must NOT unhide wsGroup while master is hidden
  const triageRow = makeFakeEl('LI', '后台巡检分诊 (Triage)');
  const triageAnchor = makeFakeEl('SPAN', '');
  append(list, triageRow);
  append(triageRow, triageAnchor);
  const cleanupTriage = hideMasterSidebarRow(triageAnchor, '/home/alice/.dsh/autopilot');
  assert.equal(triageRow.getAttribute(HIDDEN_MASTER_ROW_ATTR), 'true');
  assert.equal(wsGroup.getAttribute(HIDDEN_MASTER_WS_ATTR), 'true');
  cleanupTriage();
  assert.equal(triageRow.getAttribute(HIDDEN_MASTER_ROW_ATTR), null);
  assert.equal(wsGroup.getAttribute(HIDDEN_MASTER_WS_ATTR), 'true');
  (list.children as unknown[]).pop();

  cleanup1();
  assert.equal(masterRow.getAttribute(HIDDEN_MASTER_ROW_ATTR), null);
  assert.equal(wsGroup.getAttribute(HIDDEN_MASTER_WS_ATTR), null);

  // Case 2: Workspace has another normal session -> hides ONLY master row, keeps workspace group visible
  const otherRow = makeFakeEl('LI', '普通会话');
  append(list, otherRow);
  const cleanup2 = hideMasterSidebarRow(anchor, '/home/alice/.dsh/autopilot');
  assert.equal(masterRow.getAttribute(HIDDEN_MASTER_ROW_ATTR), 'true');
  assert.equal(wsGroup.getAttribute(HIDDEN_MASTER_WS_ATTR), null);
  cleanup2();

  // Case 3: Legacy master inside user's home `~` -> hides ONLY master row, never hides home workspace
  const homeGroup = makeFakeEl('SECTION', '~ 总管助理 (Autopilot)');
  const homeList = makeFakeEl('UL', '总管助理 (Autopilot)');
  const homeMasterRow = makeFakeEl('LI', '总管助理 (Autopilot)');
  const homeAnchor = makeFakeEl('SPAN', '');
  append(homeGroup, homeList);
  append(homeList, homeMasterRow);
  append(homeMasterRow, homeAnchor);
  const cleanup3 = hideMasterSidebarRow(homeAnchor, '~');
  assert.equal(homeMasterRow.getAttribute(HIDDEN_MASTER_ROW_ATTR), 'true');
  assert.equal(homeGroup.getAttribute(HIDDEN_MASTER_WS_ATTR), null);
  cleanup3();
});

test('scripts/autopilot-push.mjs enqueues deduplicated inbox events and stages memory candidates locally', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-autopilot-cli-'));
  const scriptPath = join(rootDir, 'scripts/autopilot-push.mjs');
  try {
    const out1 = JSON.parse(
      execFileSync(
        process.execPath,
        [scriptPath, '--state-dir', dir, '--title', 'GPU 训练完成', '--body', 'acc=89.1%', '--key', 'gpu:42'],
        { encoding: 'utf8' },
      ),
    ) as { deduplicated: boolean; event: { title: string; dedupeKey: string } };
    assert.equal(out1.deduplicated, false);
    assert.equal(out1.event.title, 'GPU 训练完成');

    const outDup = JSON.parse(
      execFileSync(
        process.execPath,
        [scriptPath, '--state-dir', dir, '--title', 'GPU 训练完成', '--body', 'dup', '--key', 'gpu:42'],
        { encoding: 'utf8' },
      ),
    ) as { deduplicated: boolean };
    assert.equal(outDup.deduplicated, true);

    const candOut = JSON.parse(
      execFileSync(
        process.execPath,
        [
          scriptPath,
          '--state-dir',
          dir,
          '--candidate',
          '日志固定存放在 /data/logs',
          '--layer',
          'project',
          '--project',
          '/tmp/rag',
        ],
        { encoding: 'utf8' },
      ),
    ) as { candidate: { content: string; suggestedLayer: string; suggestedProject: string } };
    assert.equal(candOut.candidate.content, '日志固定存放在 /data/logs');
    assert.equal(candOut.candidate.suggestedLayer, 'project');
    assert.equal(candOut.candidate.suggestedProject, '/tmp/rag');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('packaged lib/index.js, skills, and CLI run cleanly inside node_modules without src/', () => {
  const sandbox = mkdtempSync(join(tmpdir(), 'dsh-autopilot-pkg-'));
  const packageName = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8')).name as string;
  const pkgDir = join(sandbox, 'node_modules', packageName);
  const stateDir = join(sandbox, 'state');
  try {
    mkdirSync(join(pkgDir, 'scripts'), { recursive: true });
    cpSync(join(rootDir, 'package.json'), join(pkgDir, 'package.json'));
    cpSync(join(rootDir, 'cordis.bundle.yml'), join(pkgDir, 'cordis.bundle.yml'));
    cpSync(join(rootDir, 'lib'), join(pkgDir, 'lib'), { recursive: true });
    cpSync(join(rootDir, 'skills'), join(pkgDir, 'skills'), { recursive: true });
    cpSync(join(rootDir, 'scripts/autopilot-push.mjs'), join(pkgDir, 'scripts/autopilot-push.mjs'));

    const importOut = JSON.parse(
      execFileSync(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          `
            import { existsSync } from 'node:fs';
            import { fileURLToPath } from 'node:url';
            const mod = await import(${JSON.stringify(packageName)});
            const clientPath = fileURLToPath(import.meta.resolve(${JSON.stringify(packageName + '/client')}));
            const skills = mod.listBundledSkills();
            console.log(JSON.stringify({
              name: mod.name,
              inject: [...mod.inject],
              hasApply: typeof mod.apply === 'function',
              hasCreateAutopilot: typeof mod.createAutopilot === 'function',
              clientExists: existsSync(clientPath),
              skillNames: skills.map((s) => s.name),
              skillInPkg: skills.every((s) => s.skillFilePath.startsWith(${JSON.stringify(pkgDir)})),
            }));
          `,
        ],
        { cwd: sandbox, encoding: 'utf8' },
      ),
    ) as {
      name: string;
      inject: string[];
      hasApply: boolean;
      hasCreateAutopilot: boolean;
      clientExists: boolean;
      skillNames: string[];
      skillInPkg: boolean;
    };

    assert.equal(importOut.name, 'dsh-autopilot');
    assert.deepEqual(importOut.inject, ['agents', 'sessionController', 'workspaceRegistry']);
    assert.equal(importOut.hasApply, true);
    assert.equal(importOut.hasCreateAutopilot, true);
    assert.equal(importOut.clientExists, true);
    assert.ok(importOut.skillNames.includes('autopilot-memory'));
    assert.equal(importOut.skillInPkg, true);

    const cliOut = JSON.parse(
      execFileSync(
        process.execPath,
        [
          join(pkgDir, 'scripts/autopilot-push.mjs'),
          '--state-dir',
          stateDir,
          '--title',
          'Packaged CLI event',
          '--key',
          'pkg:smoke',
        ],
        { cwd: sandbox, encoding: 'utf8' },
      ),
    ) as { deduplicated: boolean; event: { title: string; dedupeKey: string } };
    assert.equal(cliOut.deduplicated, false);
    assert.equal(cliOut.event.title, 'Packaged CLI event');
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
});

test('settings, kanban, automation view, skill picker and memory hub controls invoke their HTTP routes through the mounted client', async () => {
  const require = createRequire(import.meta.url);
  const plugins = new Map<string, ComponentType>();
  const disposers: Array<() => void> = [];
  const requests: Array<{ path: string; method: string; body: Record<string, unknown> }> = [];
  const tasks: Array<Record<string, unknown>> = [];
  const nativeSchedules: Array<Record<string, unknown>> = [
    {
      id: 'nightly', kind: 'every', everySeconds: 600, title: '夜间巡检', status: 'active', prompt: '巡检日志',
      scheduledAt: '2026-12-04T10:00:00Z', updatedAt: 'rev1', target: { kind: 'session', sessionId: 'session-1' },
      executionActive: false,
    },
    {
      id: 'once-meeting', kind: 'rrule', rrule: 'DTSTART;TZID=Asia/Shanghai:20261205T120000\nRRULE:FREQ=DAILY;COUNT=1',
      title: '去314开会', status: 'active', prompt: '提醒我开会',
      scheduledAt: '2026-12-05T04:00:00Z', updatedAt: 'rev2', target: { kind: 'new_once', create: { cwd: '/demo' } },
      executionActive: false,
    },
    {
      id: 'old-ended', kind: 'at', at: '2026-12-01T00:00:00Z', title: '已过期提醒', status: 'ended', prompt: '旧提醒',
      scheduledAt: '2026-12-01T00:00:00Z', updatedAt: 'rev3', target: { kind: 'new', create: { cwd: '/demo' } },
      executionActive: false,
    },
  ];
  const openedSessions: string[] = [];
  const settings: Record<string, unknown> = { wakeMasterOnWorkerDone: false, enabledSkills: [] };
  const userPath = 'long_term/global/user_profile.md';
  const rulesPath = 'long_term/workspaces/demo/rules.md';
  const boardPath = 'runtime/workspaces/demo/board.md';
  const files = new Map([[userPath, '# Profile'], [rulesPath, '# Rules'], [boardPath, '# Board']]);
  const archive = [{ candidateId: 'old', content: 'old idea', status: 'rejected', suggestedTarget: userPath }];
  const startup = Promise.withResolvers<void>();
  let catalogFails = true;
  let masterReady = false;
  const fakeFetch = async (input: string, init: RequestInit = {}) => {
    const url = new URL(input, 'http://localhost');
    const path = url.pathname.slice('/api/autopilot'.length);
    const method = init.method || 'GET';
    const body = JSON.parse(String(init.body || '{}'));
    requests.push({ path: path + url.search, method, body });
    let result: unknown;
    switch (path) {
      case '/snapshot':
        await startup.promise;
        result = {
          settings,
          tasks,
          nativeSchedules: nativeSchedules.filter((s) => s.status !== 'ended'),
          defaultCwd: '/demo',
          workspaces: [{ path: '/demo', title: 'Demo' }],
          memory: { candidates: [], pendingProposalsCount: 0 },
        };
        break;
      case '/schedules':
        result = {
          available: true,
          items: nativeSchedules.map((s) => ({ ...s, linkedTaskId: undefined, linkedTaskTitle: undefined, isMasterTarget: false })),
        };
        break;
      case '/schedules/inactive':
        for (let i = nativeSchedules.length - 1; i >= 0; i--) {
          if (nativeSchedules[i]!.status === 'ended') nativeSchedules.splice(i, 1);
        }
        result = { ok: true };
        break;
      case '/schedules/nightly/run':
        nativeSchedules[0]!.executionActive = true;
        result = {};
        break;
      case '/schedules/nightly':
        if (method === 'DELETE') {
          const idx = nativeSchedules.findIndex((s) => s.id === 'nightly');
          if (idx >= 0) nativeSchedules.splice(idx, 1);
        } else {
          nativeSchedules[0]!.status = body.patch.active ? 'active' : 'paused';
        }
        result = {};
        break;
      case '/schedules/once-meeting':
        result = {};
        break;
      case '/schedules/once-meeting/history':
        result = {
          history: {
            id: 'once-meeting',
            records: [
              {
                id: 'rec-1',
                scheduledAt: '2026-12-05T04:00:00Z',
                deliveredAt: '2026-12-05T04:00:01Z',
                status: 'delivered',
                targetSessionId: 'meeting-sess',
              },
            ],
            earlierRecordsUnavailable: false,
            earlierRecordsPruned: false,
          },
        };
        break;
      case '/schedules/once-meeting/adopt': {
        const adopted = {
          id: 'task-adopted-1',
          title: '去314开会',
          sessionId: 'autopilot-task-adopted-1',
          cwd: '/demo',
          status: 'paused',
          summary: '已纳入看板',
          createdAt: '2026-12-04T00:00:00Z',
          updatedAt: '2026-12-04T00:00:00Z',
          running: false,
          column: 'later',
        };
        tasks.push(adopted);
        result = { task: adopted };
        break;
      }
      case '/tasks': {
        const created = {
          id: 'task-new-1',
          title: body.title,
          sessionId: 'autopilot-task-new-1',
          cwd: body.cwd || '/demo',
          status: 'running',
          summary: body.description || '',
          createdAt: '2026-12-04T00:00:00Z',
          updatedAt: '2026-12-04T00:00:00Z',
          running: true,
          column: 'running',
        };
        tasks.push(created);
        result = { task: created };
        break;
      }
      case '/catalog':
        if (catalogFails) return { ok: false, status: 503, text: async () => '{"error":"catalog offline"}' };
        result = {
          models: { groups: [{ id: 'provider', name: 'Test', models: [{ id: 'model', name: 'Model' }] }] },
          skills: [
            { name: 'autopilot-memory', description: '双轨记忆规范' },
            { name: 'review', description: '代码审查技能' },
          ],
          workspaces: [{ path: '/demo', title: 'Demo' }],
        };
        break;
      case '/bootstrap':
        if (method === 'POST' && body.ensureMaster) masterReady = true;
        result = {
          masterReady,
          workspaces: [
            {
              cwd: '/demo',
              title: 'Demo',
              wsKey: 'demo',
              boardReady: true,
              scratchpadReady: true,
              rulesReady: true,
              profileFileReady: true,
              profileReady: false,
              profileRelPath: 'long_term/workspaces/demo/profile.md',
            },
          ],
        };
        break;
      case '/memory/workspace-profile':
        result = { ok: true, task: { id: 'prof-1', title: '生成 Demo 项目画像' } };
        break;
      case '/settings':
        Object.assign(settings, body);
        result = { settings };
        break;
      case '/memory/files':
        result = {
          files: [...files].map(([relPath, content]) => ({
            relPath,
            absPath: '/state/' + relPath,
            track: relPath.split('/')[0],
            title: content,
            summary: content,
            workspaceId: relPath.includes('/workspaces/demo/') ? 'demo' : undefined,
            updatedAt: '2026-12-03T12:00:00Z',
          })),
          proposals: [],
          archivedProposals: archive,
          gitHistory: url.searchParams.get('includeGit') === '0' ? [] : [{ hash: 'abcd', date: '2026-12-03', message: 'initial' }],
        };
        break;
      case '/memory/git/history':
        result = { gitHistory: [{ hash: 'abcd', date: '2026-12-03', message: 'initial' }] };
        break;
      case '/memory/file': {
        const relPath = url.searchParams.get('path') || body.path;
        if (method === 'PUT') {
          assert.equal(new Headers(init.headers).get('If-None-Match'), files.has(relPath) ? null : '*');
          files.set(relPath, body.content);
        }
        if (method === 'DELETE') files.delete(relPath);
        result = { relPath, absPath: '/state/' + relPath, content: files.get(relPath) };
        break;
      }
      case '/memory/file/rename':
        if (files.has(body.to)) return { ok: false, status: 409, text: async () => '{"error":"target already exists"}' };
        files.set(body.to, files.get(body.from)!);
        files.delete(body.from);
        result = { relPath: body.to };
        break;
      case '/memory/search':
        result = { hits: [{ relPath: boardPath, track: 'runtime', title: '运行态', matchedHeading: '最近进展', snippet: '正在验证' }] };
        break;
      case '/memory/git/diff': result = { diff: '+approved text' }; break;
      case '/memory/git/revert': result = {}; break;
      case '/memory/tidy': result = { result: { scannedFiles: 3, deduplicatedCandidates: 3,
        exactDuplicates: 1, similarDuplicates: 1, alreadyInTarget: 1, runtimeWarnings: ['草稿超出预算'] } }; break;
      case '/memory/consolidate': result = { sessionId: 'tidy-session' }; break;
      case '/memory/proposals/old/restore': archive.pop(); result = {}; break;
      case '/memory/context-preview':
        result = { role: url.searchParams.get('role'), sections: [{ title: '注入内容', content: 'autopilot-memory' }], estimatedTokens: 143 };
        break;
      default: throw new Error('Unexpected route ' + path);
    }
    return { ok: true, status: 200, text: async () => JSON.stringify(result) };
  };

  const ctx = {
    get(name: string) { if (name === 'uiWorkspace') return { openSession: (id: string) => openedSessions.push(id) }; },
    slots: {
      inject(_name: string, fn: () => void) { fn(); },
      register(opts: { name: string; key?: string; id?: string }, component: ComponentType) {
        plugins.set(opts.name + '/' + (opts.key || opts.id), component);
        return () => {};
      },
    },
    inject() {},
    effect(fn: () => void | (() => void)) { const dispose = fn(); if (dispose) disposers.push(dispose); },
  };
  let confirmResult = true;
  const confirmPrompts: string[] = [];
  const fakeWindow = {
    confirm: (msg: string) => {
      confirmPrompts.push(msg);
      return confirmResult;
    },
    addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout,
    __ModuleLoader__: { load(mod: { factory: (load: NodeJS.Require) => { apply(ctx: unknown): void } }) {
      mod.factory(require).apply(ctx);
    } },
  };
  vm.runInNewContext(readFileSync(join(rootDir, 'lib/client.js'), 'utf8'), {
    window: fakeWindow, fetch: fakeFetch, Headers, URLSearchParams, console, setTimeout, clearTimeout,
  });
  const reactEnv = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const original = reactEnv.IS_REACT_ACT_ENVIRONMENT;
  reactEnv.IS_REACT_ACT_ENVIRONMENT = true;
  let renderer!: ReactTestRenderer;
  const mount = async (slot: string, withOverlay = false) => {
    const Component = plugins.get(slot);
    assert.ok(Component, 'Missing slot ' + slot);
    const Overlay = withOverlay ? plugins.get('shell.overlay/autopilot-overlay') : undefined;
    await act(async () => {
      renderer = create(
        Overlay
          ? createElement('div', null, createElement(Component), createElement(Overlay))
          : createElement(Component),
      );
    });
  };
  const label = (node: ReactTestInstance | string): string =>
    typeof node === 'string' ? node : node.children.map(label).join('');
  const button = (caption: string) => {
    const found = renderer.root.findAllByType('button').find((b) => label(b).trim() === caption);
    assert.ok(found, 'Missing button ' + caption);
    return found;
  };
  const click = async (caption: string) => {
    const target = button(caption);
    assert.ok(!target.props.disabled, 'Disabled button ' + caption);
    await act(async () => { target.props.onClick({ stopPropagation() {}, preventDefault() {} }); });
  };
  const toggleSwitch = async (ariaLabel: string) => {
    const sw = renderer.root.findByProps({ role: 'switch', 'aria-label': ariaLabel });
    await act(async () => { sw.props.onClick(); });
  };
  const pickDshSelect = async (ariaLabel: string, optionText: string) => {
    const trigger = renderer.root.findByProps({ 'aria-haspopup': 'listbox', 'aria-label': ariaLabel });
    await act(async () => { trigger.props.onClick(); });
    const option = renderer.root.findAllByProps({ role: 'option' }).find((el) => label(el).includes(optionText));
    assert.ok(option, `Missing option "${optionText}" in DshSelect "${ariaLabel}"`);
    await act(async () => { option.props.onClick(); });
  };
  const change = async (element: ReactTestInstance, value: string | boolean) => {
    await act(async () => { element.props.onChange({ target: { value, checked: value } }); });
  };
  const submit = async (child: ReactTestInstance) => {
    let node: ReactTestInstance | null = child;
    while (node && node.type !== 'form') node = node.parent;
    assert.ok(node);
    await act(async () => { node.props.onSubmit({ preventDefault() {} }); });
  };
  const calls = (route: string) => requests.filter((r) => r.path.split('?')[0] === route);
  try {
    assert.deepEqual(requests.map((r) => r.path), ['/snapshot']);
    await mount('settings.section/autopilot');
    assert.match(label(renderer.root), /正在读取自动挡设置/);
    assert.deepEqual(requests.map((r) => r.path), ['/snapshot', '/catalog', '/bootstrap']);
    await act(async () => { startup.resolve(); });
    assert.match(label(renderer.root), /catalog offline/);
    catalogFails = false;
    await click('重试读取');
    assert.doesNotMatch(label(renderer.root), /catalog offline/);

    // Verify DSH-native Settings redesign: zero native <fieldset>/<select>/<input type=checkbox>, no global skill checkboxes, merged guide & profiles
    assert.equal(renderer.root.findAllByType('fieldset').length, 0, 'Settings must not render raw <fieldset>');
    assert.equal(renderer.root.findAllByType('select').length, 0, 'Settings must use DshSelect instead of native <select>');
    assert.equal(
      renderer.root.findAllByType('input').filter((el) => el.props.type === 'checkbox').length,
      0,
      'Settings must use DshSwitch instead of raw checkboxes',
    );
    assert.ok(renderer.root.findAllByProps({ 'data-dual-memory-guide': '' }).length === 1, 'Dual-track guide must be merged into Settings');
    assert.ok(renderer.root.findAllByProps({ 'data-workspace-profiles': '' }).length === 1, 'Workspace profiles must be merged into Settings');
    assert.doesNotMatch(label(renderer.root), /\breview\b/, 'Global common skills must be removed from Settings');

    assert.equal(renderer.root.findByProps({ role: 'switch', 'aria-label': '向总管和子任务注入 autopilot-memory' }).props['aria-checked'], true);
    await toggleSwitch('向总管和子任务注入 autopilot-memory');
    await toggleSwitch('由总管自动选择工作区');
    await pickDshSelect('默认目录', 'Demo');
    await toggleSwitch('开启巡检分诊');
    await toggleSwitch('子任务完成时唤醒总管');
    for (const role of ['总管助理', '子任务默认', '巡检分诊', '记忆整理与画像']) {
      await pickDshSelect(role, 'Model');
    }
    assert.deepEqual(settings, {
      memorySkillEnabled: false,
      autoSelectWorkspace: false,
      defaultCwd: '/demo',
      triageEnabled: false,
      wakeMasterOnWorkerDone: true,
      enabledSkills: [],
      ...Object.fromEntries(
        ['masterModel', 'workerDefaultModel', 'triageModel', 'memoryModel'].map((key) => [
          key,
          { provider: 'provider', model: 'model' },
        ]),
      ),
    });

    await click('刷新自检');
    await click('一键初始化 (0 Token)');
    assert.deepEqual(calls('/bootstrap').at(-1)?.body, { generateMissingProfiles: false, ensureMaster: true });
    await click('AI 填充缺失画像 (1)');
    assert.deepEqual(calls('/bootstrap').at(-1)?.body, { generateMissingProfiles: true, ensureMaster: false });
    await click('AI 生成画像');
    assert.equal(calls('/memory/workspace-profile').length, 1);
    assert.match(label(renderer.root), /已就绪/);

    // Mount Main Workbench + GlobalOverlay
    await act(async () => renderer.unmount());
    await mount('main/autopilot', true);
    assert.doesNotMatch(label(renderer.root), /默认配置/);
    assert.equal(renderer.root.findAllByType('select').length, 0, 'Workbench must not use native <select>');
    assert.match(label(renderer.root), /自动化任务/, 'Workbench must have Automation tab');
    assert.match(label(renderer.root), /原生定时/, 'Native schedule card must show source badge');
    assert.match(label(renderer.root), /每 10 分钟/, 'Native schedule card must display parsed rule');
    assert.match(label(renderer.root), /仅一次/, 'RRULE COUNT=1 must be formatted as 仅一次');

  const clickIn = async (scope: ReactTestInstance, caption: string) => {
    const target = scope.findAllByType('button').find((b) => label(b).trim() === caption);
    assert.ok(target, `Missing scoped button "${caption}"`);
    assert.ok(!target.props.disabled, 'Disabled scoped button ' + caption);
    await act(async () => {
      target.props.onClick({ stopPropagation() {}, preventDefault() {} });
      await new Promise((r) => setTimeout(r, 0));
    });
  };
  const clickPrefix = async (prefix: string) => {
    const target = renderer.root.findAllByType('button').find((b) => label(b).trim().startsWith(prefix));
    assert.ok(target, `Missing button starting with "${prefix}"`);
    assert.ok(!target.props.disabled, 'Disabled button ' + prefix);
    await act(async () => {
      target.props.onClick({ stopPropagation() {}, preventDefault() {} });
      await new Promise((r) => setTimeout(r, 0));
    });
  };
  const nightlyCard = () => renderer.root.findByProps({ 'data-native-schedule': 'nightly' });
    const scheduleColumn = () =>
      renderer.root.findAllByType('section').find((section) =>
        section.findAllByProps({ 'data-native-schedule': 'nightly' }).length)?.props['data-column'];
    assert.equal(scheduleColumn(), 'later');
    await clickIn(nightlyCard(), '会话');
    assert.deepEqual(openedSessions, ['session-1']);
    await clickIn(nightlyCard(), '暂停');
    await clickIn(nightlyCard(), '恢复');
    assert.deepEqual(calls('/schedules/nightly').map((r) => r.body), [
      { patch: { active: false }, expectedUpdatedAt: 'rev1' },
      { patch: { active: true }, expectedUpdatedAt: 'rev1' },
    ]);
    await clickIn(nightlyCard(), '立即运行');
    assert.equal(calls('/schedules/nightly/run')[0]?.method, 'POST');
    assert.equal(scheduleColumn(), 'running');
    await clickIn(nightlyCard(), '删除');
    assert.equal(calls('/schedules/nightly').at(-1)?.path, '/schedules/nightly?expectedUpdatedAt=rev1');
    assert.equal(scheduleColumn(), undefined);

    // Automation View tab: filters, ScheduleDetailDrawer, delivery history, adopt into Kanban, clear ended
    await clickPrefix('自动化任务');
    assert.ok(renderer.root.findAllByProps({ 'data-autopilot-automation-view': '' }).length === 1);
    const meetingRow = renderer.root.findByProps({ 'data-automation-item': 'once-meeting' });
    await act(async () => { meetingRow.props.onClick(); });
    assert.ok(renderer.root.findAllByProps({ 'data-autopilot-schedule-drawer': '' }).length === 1);
    const meetingPrompt = renderer.root.findByProps({ placeholder: '说明任务内容和预期结果' }).props.value;
    await change(renderer.root.findByProps({ placeholder: '例如：每日阅读摘要' }), '改名');
    await clickPrefix('保存修改');
    const savedPatch = calls('/schedules/once-meeting').at(-1)?.body.patch;
    assert.deepEqual(savedPatch, { title: '改名', prompt: meetingPrompt });
    await clickPrefix('任务运行记录');
    assert.equal(calls('/schedules/once-meeting/history').length, 1);
    assert.match(label(renderer.root), /已投递/);
    await clickPrefix('纳入看板');
    assert.equal(calls('/schedules/once-meeting/adopt').length, 1);

    // Clear ended schedules
    const endedTab = renderer.root.findAllByProps({ role: 'tab' }).find((el) => label(el).includes('已结束'))!;
    await act(async () => { endedTab.props.onClick(); });
    await clickPrefix('清理已结束');
    assert.equal(calls('/schedules/inactive').length, 1);

    // CreateTaskModal + SkillPicker (additive skill selector)
    await clickPrefix('新建');
    const createModal = () => renderer.root.findByProps({ 'data-create-task-modal': '' });
    assert.equal(createModal().findAllByType('select').length, 0, 'CreateTaskModal must not use native <select>');
    assert.match(label(createModal()), /手动创建自动化任务/, 'Clicking + 新建 on Automation tab should default to automation creation mode');
    const runModeBtn = createModal().findAllByType('button').find((b) => label(b).includes('立即执行'))!;
    await act(async () => { runModeBtn.props.onClick(); });
    const titleInput = createModal().findByProps({ placeholder: '例如：排查接口超时并给出最小修复方案' });
    await change(titleInput, '重构权限模块');
    const advBtn = createModal().findAllByType('button').find((b) => label(b).includes('模型与技能配置'))!;
    await act(async () => { advBtn.props.onClick(); });
    const addSkillBtn = createModal().findAllByType('button').find((b) => label(b).includes('添加技能'))!;
    await act(async () => { addSkillBtn.props.onClick(); });
    const reviewOption = createModal().findAllByProps({ role: 'option' }).find((el) => label(el).includes('review'))!;
    await act(async () => { reviewOption.props.onClick(); });
    assert.ok(createModal().findAllByProps({ 'data-skill-chip': 'review' }).length === 1);
    await submit(createModal());
    assert.equal(calls('/tasks').length, 1);
    assert.deepEqual(calls('/tasks')[0]?.body.skills, ['review']);

    // Memory Hub: decluttered (no + 新建 .md, no dual banner, no workspace profile strip), unified filter/search, lazy Git history
    await clickPrefix('记忆中心');
    assert.equal(
      renderer.root.findAllByType('button').some((b) => label(b).includes('新建 .md')),
      false,
      '+ 新建 .md button must be removed',
    );
    assert.equal(renderer.root.findAllByProps({ 'data-dual-memory-guide': '' }).length, 0);
    assert.equal(renderer.root.findAllByProps({ 'data-workspace-profiles': '' }).length, 0);
    assert.equal(calls('/memory/files').at(-1)?.path, '/memory/files?includeGit=0');
    assert.equal(calls('/memory/git/history').length, 0, 'Git history must be lazy-loaded');
    assert.equal(button('删除文件').props.disabled, true);
    assert.ok(!calls('/memory/context-preview').length);

    await pickDshSelect('筛选记忆轨道', '运行 A');
    await pickDshSelect('筛选工作区', 'demo');
    const searchInput = renderer.root.findByProps({ placeholder: '输入关键词实时筛选 .md，按 Enter 全文搜索正文…' });
    await change(searchInput, '进展');
    await submit(searchInput);
    assert.equal(calls('/memory/search')[0]?.path, '/memory/search?q=%E8%BF%9B%E5%B1%95&track=runtime&workspaceId=demo');
    assert.match(label(renderer.root), /最近进展/);
    await click('打开编辑');
    assert.equal(renderer.root.findByProps({ className: 'ap-textarea ap-md-editor' }).props.value, '# Board');
    await click('重命名');
    const rename = renderer.root.findByProps({ 'aria-label': '新文件路径' });
    await change(rename, userPath);
    await submit(rename);
    assert.match(label(renderer.root), /target already exists/);
    await change(rename, 'runtime/workspaces/demo/notes.md');
    await submit(rename);
    assert.deepEqual(calls('/memory/file/rename').at(-1)?.body, { from: boardPath, to: 'runtime/workspaces/demo/notes.md' });
    confirmResult = false;
    await click('删除文件');
    assert.equal(calls('/memory/file').filter((r) => r.method === 'DELETE').length, 0, 'cancelling confirm must abort delete');
    confirmResult = true;
    await click('删除文件');
    assert.equal(
      calls('/memory/file').find((r) => r.method === 'DELETE')?.path,
      '/memory/file?path=runtime%2Fworkspaces%2Fdemo%2Fnotes.md',
    );

    // Edit an existing long_term file (no + 新建 .md), save, then lazy-load Git history
    await pickDshSelect('筛选记忆轨道', '全部轨道');
    await pickDshSelect('筛选工作区', '全部工作区');
    await change(searchInput, '');
    const rulesBtn = renderer.root.findAllByType('button').find((b) => label(b).includes(rulesPath))!;
    await act(async () => { rulesBtn.props.onClick(); });
    await change(renderer.root.findByProps({ className: 'ap-textarea ap-md-editor' }), '# Updated Rules');
    await click('保存更改');
    assert.equal(files.get(rulesPath), '# Updated Rules');

    await click('Git 记录');
    assert.equal(calls('/memory/git/history').length, 1);
    await click('查看提交 Diff');
    assert.match(label(renderer.root), /\+approved text/);
    confirmResult = false;
    await click('回退当前文件');
    await click('回退整个长期库');
    assert.equal(calls('/memory/git/revert').length, 0, 'cancelling confirm must abort git revert');
    confirmResult = true;
    await click('回退当前文件');
    await click('回退整个长期库');
    assert.deepEqual(calls('/memory/git/revert').map((r) => r.body), [
      { hash: 'abcd', relPath: rulesPath },
      { hash: 'abcd' },
    ]);
    assert.ok(confirmPrompts.some((msg) => msg.includes('删除记忆文件')));
    assert.ok(confirmPrompts.some((msg) => msg.includes('回退至提交 abcd')));

    await click('整理去重');
    assert.match(label(renderer.root), /草稿超出预算/);
    await click('AI 智能整理提案');
    assert.match(label(renderer.root), /tidy-session/);
    await click('已归档 (1)');
    await click('放回待审');
    assert.equal(calls('/memory/proposals/old/restore')[0]?.method, 'POST');
    await click('待审 (0)');
    await click('展开预览');
    assert.match(label(renderer.root), /143 tokens/);
    assert.match(label(renderer.root), /autopilot-memory/);
    await pickDshSelect('预览角色', 'Worker');
    await click('刷新预览');
    assert.deepEqual(calls('/memory/context-preview').map((r) => r.path), [
      '/memory/context-preview?role=master',
      '/memory/context-preview?role=worker&cwd=%2Fdemo',
      '/memory/context-preview?role=worker&cwd=%2Fdemo',
    ]);
  } finally {
    if (renderer) await act(async () => renderer.unmount());
    for (const dispose of disposers.reverse()) dispose();
    if (original === undefined) delete reactEnv.IS_REACT_ACT_ENVIRONMENT;
    else reactEnv.IS_REACT_ACT_ENVIRONMENT = original;
  }
});
