import { useEffect } from 'react';
import { AutopilotWorkbench } from './components/AutopilotWorkbench.tsx';
import { AutopilotSettingsSection } from './components/AutopilotSettingsSection.tsx';
import { CompassIcon } from './components/Icons.tsx';
import { GlobalOverlay } from './components/GlobalOverlay.tsx';
import { AutopilotHeaderAction, RightDockKanban, RightDockTabTitle } from './components/RightDockKanban.tsx';
import {
  AutopilotPanelIcon,
  AutopilotPanelTrailing,
  MasterPanelIcon,
  SessionRowDot,
  SessionRowHider,
} from './components/SidebarItems.tsx';
import { clientStore, useAutopilotStore } from './store.ts';
import { ensureAutopilotStyles } from './styles.ts';
import type { DshClientContext, DshGlobalSlotProps, DshSettingsSectionProps } from './types.ts';

const NS = 'autopilot';
const PANEL_ID = 'autopilot';
const MASTER_PANEL_ID = 'autopilot-master';
const DOCK_TAB_ID = 'dsh-autopilot-dock';
const DOCK_TAB_KIND = 'autopilot-kanban';

export const name = 'dsh-autopilot';
export const inject = ['slots', 'locale'] as const;

function MasterSessionLauncher({ openSession }: { openSession: (sessionId: string) => void }) {
  const masterId = useAutopilotStore((s) => s.snapshot?.masterSessionId) || 'autopilot-master';

  useEffect(() => {
    openSession(masterId);
  }, [masterId, openSession]);

  return (
    <div className="ap-page" data-autopilot-master-launcher="">
      <div className="ap-placeholder-box">
        <div>正在打开总管助理会话…</div>
        <div>
          <button type="button" className="ap-btn ap-btn-primary" onClick={() => openSession(masterId)}>
            进入总管助理对话
          </button>
        </div>
      </div>
    </div>
  );
}

export function apply(ctx: DshClientContext): void {
  if (ctx.locale) {
    ctx.effect(
      () =>
        ctx.locale!.register(NS, {
          zh: { settingsNav: '自动挡', masterPanel: '总管助理', panel: '看板（自动化任务）', tabTitle: '总管看板' },
          en: { settingsNav: 'Autopilot', masterPanel: 'Chief Assistant', panel: 'Kanban (Automation)', tabTitle: 'Autopilot Board' },
        }),
      'dsh-autopilot: locale',
    );
  }

  ctx.effect(() => ensureAutopilotStyles(), 'dsh-autopilot: styles');

  ctx.effect(() => {
    clientStore.start();
    return () => {
      clientStore.dispose();
    };
  }, 'dsh-autopilot: store & SSE');

  let layoutSvc = ctx.get?.('layout') as DshClientContext['layout'] | undefined;
  let workspaceSvc = ctx.get?.('uiWorkspace') as DshClientContext['uiWorkspace'] | undefined;

  if (typeof ctx.inject === 'function') {
    ctx.inject(['layout'], (c) => {
      layoutSvc = c.layout ?? (c.get?.('layout') as DshClientContext['layout'] | undefined);
      c.effect?.(() => () => {
        layoutSvc = undefined;
      }, 'dsh-autopilot: layout ref');
    });
    ctx.inject(['uiWorkspace'], (c) => {
      workspaceSvc = c.uiWorkspace ?? (c.get?.('uiWorkspace') as DshClientContext['uiWorkspace'] | undefined);
      c.effect?.(() => () => {
        workspaceSvc = undefined;
      }, 'dsh-autopilot: workspace ref');
    });
  }

  const openSession = (sessionId: string) => {
    const layout = layoutSvc ?? (ctx.get?.('layout') as DshClientContext['layout'] | undefined);
    layout?.selectPanel(null);
    const uiWorkspace = workspaceSvc ?? (ctx.get?.('uiWorkspace') as DshClientContext['uiWorkspace'] | undefined);
    uiWorkspace?.openSession(sessionId);
  };

  const openWorkbench = () => {
    const layout = layoutSvc ?? (ctx.get?.('layout') as DshClientContext['layout'] | undefined);
    layout?.selectPanel(PANEL_ID);
  };

  const openMemoryFile = (relPath: string, closeSettings?: () => void) => {
    clientStore.openMemoryFile(relPath);
    openWorkbench();
    // Dismiss DSH Settings modal if open so the user lands straight on the Memory Hub file.
    if (typeof closeSettings === 'function') {
      closeSettings();
      return;
    }
    if (typeof document !== 'undefined' && typeof KeyboardEvent === 'function') {
      try {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      } catch {
        // Ignore in headless test environments.
      }
    }
  };

  ctx.slots.inject('settings.section', () =>
    ctx.slots.register(
      { name: 'settings.section', id: PANEL_ID, order: 50, locale: NS,
        label: () => ctx.locale?.bind(NS)('settingsNav') ?? '自动挡' },
      (props?: DshSettingsSectionProps) => (
        <AutopilotSettingsSection openMemoryFile={(relPath) => openMemoryFile(relPath, props?.close)} />
      ),
    ),
  );
  ctx.slots.inject('settings.section.icon', () =>
    ctx.slots.register(
      { name: 'settings.section.icon', id: PANEL_ID, locale: NS },
      ({ size = 16 }: { size?: number }) => <CompassIcon size={size} />,
    ),
  );

  // Main panel 1: Kanban + Memory Workbench (opened by sidebar "看板")
  ctx.slots.inject('main', () =>
    ctx.slots.register(
      { name: 'main', key: PANEL_ID, locale: NS },
      (props: DshGlobalSlotProps) => <AutopilotWorkbench {...props} openSession={openSession} />,
    ),
  );

  // Main panel 2: Chief Assistant session launcher (opened by sidebar "总管助理" -> immediately opens master session)
  ctx.slots.inject('main', () =>
    ctx.slots.register(
      { name: 'main', key: MASTER_PANEL_ID, locale: NS },
      () => <MasterSessionLauncher openSession={openSession} />,
    ),
  );

  // Sidebar item 2 (order: -100): 看板 (Workbench; Needs-You badge mounted via sidebar.panellist.trailing)
  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register(
      {
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: -100,
        locale: NS,
        label: () => ctx.locale?.bind(NS)('panel') ?? '看板（自动化任务）',
      },
      (props: { size?: number }) => <AutopilotPanelIcon {...props} />,
    ),
  );

  ctx.slots.inject('sidebar.panellist.trailing', () =>
    ctx.slots.register(
      {
        name: 'sidebar.panellist.trailing',
        id: PANEL_ID,
        locale: NS,
      },
      (props: { wide?: boolean; active?: boolean } & DshGlobalSlotProps) => <AutopilotPanelTrailing {...props} />,
    ),
  );

  // Sidebar item 1 (order: -101, frontmost): 总管助理 (opens native autopilot-master conversation session)
  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register(
      {
        name: 'sidebar.panellist',
        id: MASTER_PANEL_ID,
        order: -101,
        locale: NS,
        label: () => ctx.locale?.bind(NS)('masterPanel') ?? '总管助理',
      },
      (props: { size?: number }) => <MasterPanelIcon {...props} />,
    ),
  );

  ctx.slots.inject('sidebar.session.row.leading', () =>
    ctx.slots.register(
      { name: 'sidebar.session.row.leading', id: 'autopilot-row-dot', order: 5, locale: NS },
      (props: { sessionId: string }) => <SessionRowDot sessionId={props.sessionId} />,
    ),
  );

  // Mounted unconditionally in DSH 0.3.x (even when running/pending/archived) so hidden rows never reappear.
  ctx.slots.inject('sidebar.session.row.trailing', () =>
    ctx.slots.register(
      { name: 'sidebar.session.row.trailing', id: 'autopilot-row-hider', order: 99, locale: NS },
      (props: { sessionId: string }) => <SessionRowHider sessionId={props.sessionId} />,
    ),
  );

  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register(
      { name: 'shell.overlay', id: 'autopilot-overlay', locale: NS },
      () => <GlobalOverlay />,
    ),
  );

  if (typeof ctx.inject === 'function') {
    ctx.inject(['sidebarRightTabs', 'sidebarRight'], (srCtx) => {
      const tabs = srCtx.sidebarRightTabs;
      const right = srCtx.sidebarRight;
      if (!tabs || !right) return;

      srCtx.effect(
        () =>
          tabs.register({
            id: DOCK_TAB_ID,
            kind: DOCK_TAB_KIND,
            multiple: false,
            keepMounted: true,
            priority: 'extension',
            title: () => '总管看板',
            guide: [
              {
                id: 'autopilot-kanban-guide',
                order: 20,
                title: () => '总管看板',
                description: () => '在总管对话旁实时查看待办与运行中任务并一键拍板',
              },
            ],
          }),
        'dsh-autopilot: right tab def',
      );

      srCtx.slots.inject('sidebar.right.pane.tab', () =>
        srCtx.slots.register(
          { name: 'sidebar.right.pane.tab', key: DOCK_TAB_ID, locale: NS },
          (props: DshGlobalSlotProps) => (
            <RightDockKanban {...props} openSession={openSession} openWorkbench={openWorkbench} />
          ),
        ),
      );

      srCtx.slots.inject('sidebar.right.pane.tab.title', () =>
        srCtx.slots.register(
          { name: 'sidebar.right.pane.tab.title', key: DOCK_TAB_ID, locale: NS },
          () => <RightDockTabTitle />,
        ),
      );

      const openDock = () => {
        try {
          right.openTab(DOCK_TAB_KIND);
        } catch {
          // Ignore if no Session is currently mounted in the main pane.
        }
      };

      srCtx.slots.inject('conversation.session.header.utilities', () =>
        srCtx.slots.register(
          { name: 'conversation.session.header.utilities', id: 'autopilot-dock-toggle', order: -6, locale: NS },
          (props: DshGlobalSlotProps) => <AutopilotHeaderAction {...props} onOpenDock={openDock} />,
        ),
      );

      // Gentle auto-open of right-dock Kanban the FIRST time autopilot-master mounts in this browser session.
      const autoOpened = new Set<string>();
      const mounted = right.mounted;
      if (mounted) {
        let timer: number | undefined;
        const maybeOpenOnMaster = () => {
          const currentSession = mounted.getSnapshot();
          const masterId = clientStore.getSnapshot().snapshot?.masterSessionId ?? 'autopilot-master';
          if (currentSession !== masterId || autoOpened.has(currentSession)) return;
          autoOpened.add(currentSession);
          const existing = right.tabsIn?.(currentSession) ?? [];
          if (existing.some((t) => t.kind === DOCK_TAB_KIND)) return;
          if (timer !== undefined) window.clearTimeout(timer);
          // Wait one tick so SidebarRight's React seat has committed its session store before openTab.
          timer = window.setTimeout(() => {
            timer = undefined;
            if (mounted.getSnapshot() === currentSession) openDock();
          }, 80);
        };
        const unsub = mounted.subscribe(maybeOpenOnMaster);
        maybeOpenOnMaster();
        srCtx.effect(() => () => {
          unsub();
          if (timer !== undefined) window.clearTimeout(timer);
        }, 'dsh-autopilot: auto-open right dock');
      }
    });
  }
}
