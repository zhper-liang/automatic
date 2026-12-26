import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { AutopilotBridge, type ConnectionLike } from './bridge.ts';
import { HeartbeatEngine } from './heartbeat.ts';
import { EventInbox } from './inbox.ts';
import { MemoryManager } from './memory.ts';
import { SessionRouter } from './router.ts';
import { listBundledSkillDefinitions, DEFAULT_BUNDLED_SKILL_NAME } from './skills.ts';
import { AutopilotStore } from './store.ts';
import { MasterTelemetry } from './telemetry.ts';
import { buildAutopilotTools } from './tools.ts';
import type { AutopilotConfig, Disposer, DshContext } from './types.ts';

export const name = 'dsh-autopilot';
export const inject = ['agents', 'sessionController', 'workspaceRegistry'] as const;

function expandHome(inputPath: string): string {
  if (inputPath === '~') return homedir();
  if (inputPath.startsWith('~/')) return resolve(homedir(), inputPath.slice(2));
  return resolve(inputPath);
}

export interface AutopilotInstance {
  readonly store: AutopilotStore;
  readonly inbox: EventInbox;
  readonly memory: MemoryManager;
  readonly telemetry: MasterTelemetry;
  readonly router: SessionRouter;
  readonly heartbeat: HeartbeatEngine;
  readonly bridge: AutopilotBridge;
  dispose(): void;
}

/** Instantiates and mounts dsh-autopilot onto a DSH Cordis Context. */
export function createAutopilot(ctx: DshContext, config: AutopilotConfig): AutopilotInstance {
  const now = config.now ?? (() => new Date());
  const fetchImpl = config.fetchImpl ?? fetch;
  const stateDir = expandHome(config.stateDir || '~/.dsh/autopilot');
  const masterCwd = expandHome(config.masterCwd || stateDir);
  const defaultCwd = expandHome(config.defaultCwd || process.cwd());
  const masterSessionId = config.masterSessionId ?? 'autopilot-master';
  const masterTitle = config.masterTitle ?? '总管助理 (Autopilot)';

  const store = new AutopilotStore(stateDir);
  const inbox = new EventInbox(stateDir, now);
  const memory = new MemoryManager(store, config.memoryDistiller, fetchImpl, now);
  const telemetry = new MasterTelemetry(stateDir, now);

  const router: SessionRouter = new SessionRouter({
    ctx,
    store,
    inbox,
    memory,
    telemetry,
    contextSync: config.contextSync,
    triageModel: config.triageModel,
    memoryModel: config.memoryModel,
    triageEnabled: config.triageEnabled,
    masterSessionId,
    masterTitle,
    masterCwd,
    defaultCwd,
    wakeMasterOnWorkerDone: config.wakeMasterOnWorkerDone,
    now,
    toolsFor: (role, task, sessionId) =>
      buildAutopilotTools({
        role,
        task,
        sessionId,
        triageSessionId: role === 'triage' ? sessionId : undefined,
        store,
        router,
        memory,
        notify: config.notify,
        quietHours: config.quietHours,
        now,
        fetchImpl,
      }),
  });

  const heartbeat = new HeartbeatEngine({
    store,
    inbox,
    router,
    intervalMinutes: config.heartbeatMinutes ?? 15,
    cooldownMinutes: config.defaultNudgeCooldownMinutes ?? 240,
    quietHours: config.quietHours,
    schedules: config.schedules,
    notify: config.notify,
    forcePhonePushOnFollowup: config.forcePhonePushOnFollowup ?? false,
    now,
    fetchImpl,
    onError: (error) => ctx.logger?.warn?.('[dsh-autopilot] heartbeat tick failed:', error),
  });

  const bridge = new AutopilotBridge({
    ctx,
    store,
    inbox,
    memory,
    router,
    heartbeat,
    now,
    // Resolve `connection` dynamically per request so late-mounted browser auth is never bypassed.
    getConnection: () => ctx.get?.('connection') as ConnectionLike | undefined,
  });

  const extraDisposers: Disposer[] = [];

  const mountMemorySkill = (scope: DshContext) => {
    const registry = scope.skills;
    if (!registry?.register) return;
    const skill = listBundledSkillDefinitions().find(item => item.name === DEFAULT_BUNDLED_SKILL_NAME);
    if (!skill) throw new Error('Missing bundled autopilot-memory skill');
    const attach = () => {
      let disposeSkill: Disposer | null = null;
      const syncSkill = () => {
        const enabled = store.readSettings().memorySkillEnabled !== false;
        if (enabled && !disposeSkill) {
          disposeSkill = registry.register!({
            name: skill.name, description: skill.description, content: skill.content, whenToUse: skill.whenToUse,
            path: skill.skillFilePath, source: 'bundled', resourceBase: { kind: 'directory', path: skill.dirPath },
            invocation: { modelInvocable: true, userInvocable: true },
          });
        } else if (!enabled && disposeSkill) {
          const prev = disposeSkill;
          disposeSkill = null;
          prev();
        }
      };
      syncSkill();
      const unsub = router.subscribe((ev) => {
        if (ev.reason === 'settings') syncSkill();
      });
      return () => {
        unsub();
        if (disposeSkill) {
          const prev = disposeSkill;
          disposeSkill = null;
          prev();
        }
      };
    };
    if (scope.effect) scope.effect(attach, 'dsh-autopilot.memorySkill()');
    else extraDisposers.push(attach());
  };
  if (ctx.inject) ctx.inject(['skills'], mountMemorySkill);
  else mountMemorySkill(ctx);

  if (typeof ctx.inject === 'function') {
    ctx.inject(['webServer'], (webCtx) => {
      if (!webCtx.webServer) return;
      const register = () =>
        webCtx.webServer!.register({
          kind: 'prefix',
          path: '/api/autopilot',
          handler: (req, res, peer) => bridge.handleHttp(req, res, peer),
        });
      if (typeof webCtx.effect === 'function') {
        webCtx.effect(register, 'dsh-autopilot.webRoutes()');
      } else {
        extraDisposers.push(register());
      }
    });
  } else if (ctx.webServer) {
    extraDisposers.push(
      ctx.webServer.register({
        kind: 'prefix',
        path: '/api/autopilot',
        handler: (req, res, peer) => bridge.handleHttp(req, res, peer),
      }),
    );
  }

  if (typeof ctx.on === 'function') {
    extraDisposers.push(
      ctx.on('schedule/changed', () => {
        router.notifyExternalChange('schedule-changed');
      }),
    );
  }

  router.install();
  heartbeat.start();

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const d of extraDisposers.splice(0).reverse()) {
      try {
        d();
      } catch {
        // Ignore teardown error from optional hooks.
      }
    }
    bridge.dispose();
    heartbeat.stop();
    router.dispose();
  };

  if (typeof ctx.effect === 'function') {
    ctx.effect(() => () => dispose(), 'dsh-autopilot.dispose()');
  } else {
    ctx.on('dispose', dispose);
  }

  return { store, inbox, memory, telemetry, router, heartbeat, bridge, dispose };
}

/** Standard DSH Cordis plugin entry point. */
export function apply(ctx: DshContext, config: AutopilotConfig = { stateDir: '~/.dsh/autopilot' }): void {
  const autopilot = createAutopilot(ctx, config);
  let disposed = false;
  const markDisposed = () => {
    disposed = true;
  };
  if (typeof ctx.effect === 'function') {
    ctx.effect(() => markDisposed, 'dsh-autopilot.startupGuard()');
  } else {
    ctx.on('dispose', markDisposed);
  }

  // After DSH finishes booting all plugins (including agent-loop & presets), create Master ONLY if
  // it has not been persisted yet; an already-persisted Master hydrates lazily on first open/message
  // so startup does not pay full session deserialization cost.
  const loader = ctx.get?.('loader') as { await?: () => Promise<void> } | undefined;
  const settled = loader?.await ? loader.await() : Promise.resolve();
  void settled
    .then(async () => {
      if (disposed) return;
      await autopilot.router.runBootstrap({ ensureMaster: true, generateMissingProfiles: false });
    })
    .catch((error) => {
      ctx.logger?.warn?.('[dsh-autopilot] failed to initialize master session on startup:', error);
    });
}

export * from './types.ts';
export { AutopilotBridge, checkRequestTrust } from './bridge.ts';
export { AutopilotStore, normalizeProjectCwd, projectKeyForCwd } from './store.ts';
export { FileMemoCache, atomicWriteFile, withFileLock } from './filememo.ts';
export {
  DualMemoryStore,
  validateBoardFrontmatter,
  projectBoardMetadata,
  TEMPLATE_MARKER,
  isTemplatePlaceholder,
  stripTemplateMarker,
} from './dual-memory.ts';
export { EventInbox } from './inbox.ts';
export { MemoryManager, MEMORY_SOFT_PRIOR_DISCLAIMER } from './memory.ts';
export { SessionRouter, projectTaskView, extractTurns } from './router.ts';
export {
  compileMasterContext,
  buildMasterPrompt,
  buildWorkerPrompt,
  buildTriagePrompt,
  buildDistillPrompt,
  buildWorkspaceProfileProposalPrompt,
  formatInboxBatch,
  formatTriageEscalation,
} from './prompts.ts';
export { HeartbeatEngine } from './heartbeat.ts';
export { MasterContextSync } from './context-sync.ts';
export { DEFAULT_BUNDLED_SKILL_NAME, DEFAULT_ENABLED_SKILLS, listBundledSkills, listBundledSkillDefinitions, resolveEffectiveSkills, renderBundledSkillsBlock } from './skills.ts';
export {
  TriageCoordinator,
  TRIAGE_SESSION_PREFIX,
  DISTILL_SESSION_PREFIX,
  isTriageSessionId,
  isDistillSessionId,
  parseFallbackTriageVerdict,
} from './triage.ts';
export { MasterTelemetry, extractSessionDiagnostics } from './telemetry.ts';
export { isQuietTime, sendPhoneNotification } from './notify.ts';
