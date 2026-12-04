import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import {
  buildRecurringTimingPayload,
  collectNativePendingSessions,
  computeSnoozeIso,
  countNeedsYouTotal,
  filterTasksForBoard,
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
    useSyncExternalStore: (_sub: unknown, getSnap: () => unknown) => getSnap(),
    useState: (init: unknown) => [init, () => {}],
    useEffect: (_fn: () => void) => {},
    useMemo: (fn: () => unknown) => fn(),
    useRef: (init: unknown) => ({ current: init }),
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

    const fakeClientCtx = {
      effect(exec: () => (() => void) | void) {
        const cleanup = exec();
        if (typeof cleanup === 'function') cleanups.push(cleanup);
        return () => cleanup?.();
      },
      locale: {
        register: () => () => {},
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
