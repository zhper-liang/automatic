import type { EventInbox } from './inbox.ts';
import { isQuietTime, sendPhoneNotification } from './notify.ts';
import type { SessionRouter } from './router.ts';
import type { AutopilotStore } from './store.ts';
import type { NotifyConfig, QuietHoursConfig, ScheduleRule, Task } from './types.ts';

export interface HeartbeatOptions {
  store: AutopilotStore;
  inbox: EventInbox;
  router: SessionRouter;
  intervalMinutes: number;
  cooldownMinutes: number;
  /** Optional delay before running an initial catch-up tick on start() (default 5000ms; 0 disables). */
  startupCatchupMs?: number;
  quietHours?: QuietHoursConfig;
  schedules?: ScheduleRule[];
  notify?: NotifyConfig;
  forcePhonePushOnFollowup?: boolean;
  now: () => Date;
  fetchImpl: typeof fetch;
  onError?: (error: unknown) => void;
}

export interface HeartbeatResult {
  skipped?: 'quiet-hours' | 'nothing-due';
  nudgedTaskIds: string[];
  wokenSnoozedIds: string[];
  wokenWorkerIds: string[];
  skippedBusyIds: string[];
  firedScheduleIds: string[];
  drainedEvents: number;
  phoneNotified: boolean;
}

const DEADLINE_LEAD_MS = 24 * 60 * 60 * 1000;

function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseClockMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return hour * 60 + minute;
}

/**
 * Distinguishes one-shot explicit `nextNudgeAt` alarms from approaching `deadline` periodic cooldown checks.
 */
function classifyFollowupDue(task: Task, nowMs: number, cooldownMs: number): 'nudge' | 'deadline' | null {
  if (task.status !== 'active' && task.status !== 'waiting_user') return null;

  if (task.nextNudgeAt) {
    const nudgeMs = Date.parse(task.nextNudgeAt);
    if (Number.isFinite(nudgeMs) && nudgeMs <= nowMs) return 'nudge';
  }

  if (task.deadline) {
    const deadlineMs = Date.parse(task.deadline);
    const lastNudgedMs = task.lastNudgedAt ? Date.parse(task.lastNudgedAt) : 0;
    if (
      Number.isFinite(deadlineMs) &&
      deadlineMs - nowMs <= DEADLINE_LEAD_MS &&
      nowMs - lastNudgedMs >= cooldownMs
    ) {
      return 'deadline';
    }
  }

  return null;
}

function isSnoozeDue(task: Task, nowMs: number): boolean {
  if (task.status !== 'paused' || !task.snoozedUntil) return false;
  const untilMs = Date.parse(task.snoozedUntil);
  return Number.isFinite(untilMs) && untilMs <= nowMs;
}

function isScheduleDue(rule: ScheduleRule, now: Date, lastDateKey?: string): boolean {
  if (rule.enabled === false) return false;
  const today = localDateKey(now);
  if (lastDateKey === today) return false;
  if (rule.daysOfWeek?.length && !rule.daysOfWeek.includes(now.getDay())) return false;

  const targetMinutes = parseClockMinutes(rule.time);
  if (targetMinutes === null) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return nowMinutes >= targetMinutes;
}

/**
 * Two-stage Deterministic Gatekeeper Timer (Snooze Wakeups + Follow-ups + Legacy Standing Schedules).
 * - Stage 1 (deterministic script): 0-token Kanban snooze wakeups run even during quietHours;
 *   follow-ups skip busy running workers, clear one-shot `nextNudgeAt`, and respect `quietHours`.
 * - Stage 2 (Master brain): woken via EventInbox only when actionable events exist; outputs `NO_ACTION` when silent.
 */
export class HeartbeatEngine {
  private readonly options: HeartbeatOptions;
  private timer?: ReturnType<typeof setInterval>;
  private catchupTimer?: ReturnType<typeof setTimeout>;
  private running = false;

  constructor(options: HeartbeatOptions) {
    this.options = options;
  }

  start(): void {
    if (this.timer) return;
    const intervalMs = Math.max(60_000, this.options.intervalMinutes * 60_000);
    this.timer = setInterval(() => {
      void this.tick().catch((error) => this.options.onError?.(error));
    }, intervalMs);
    this.timer.unref?.();

    const catchupMs = this.options.startupCatchupMs ?? 5_000;
    if (catchupMs > 0) {
      this.catchupTimer = setTimeout(() => {
        this.catchupTimer = undefined;
        void this.tick().catch((error) => this.options.onError?.(error));
      }, catchupMs);
      this.catchupTimer.unref?.();
    }
  }

  stop(): void {
    if (this.catchupTimer) {
      clearTimeout(this.catchupTimer);
      this.catchupTimer = undefined;
    }
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = undefined;
  }

  /** Manual immediate gatekeeper tick (exposed to Kanban Nudge button). */
  async nudge(): Promise<HeartbeatResult> {
    return this.tick();
  }

  async tick(): Promise<HeartbeatResult> {
    if (this.running) {
      return {
        skipped: 'nothing-due',
        nudgedTaskIds: [],
        wokenSnoozedIds: [],
        wokenWorkerIds: [],
        skippedBusyIds: [],
        firedScheduleIds: [],
        drainedEvents: 0,
        phoneNotified: false,
      };
    }
    this.running = true;

    try {
      const now = this.options.now();
      const nowMs = now.getTime();
      const nowIso = now.toISOString();
      const todayKey = localDateKey(now);
      const cooldownMs = Math.max(5, this.options.cooldownMinutes) * 60_000;

      // 0) Zero-token Kanban snooze wakeups (`snoozeAction !== 'wake_worker'`) run even during quietHours
      //    because moving a card back to "Needs You" consumes 0 LLM tokens and sends no phone alert.
      const allSnoozedDue = this.options.store
        .listTasks({ status: 'paused' })
        .filter((task) => isSnoozeDue(task, nowMs));

      const notifySnoozedDue = allSnoozedDue.filter((task) => task.snoozeAction !== 'wake_worker');
      for (const task of notifySnoozedDue) {
        this.options.store.updateTask(
          task.id,
          {
            status: 'waiting_user',
            attention: true,
            attentionReason: 'followup',
            snoozedUntil: undefined,
            snoozeAction: undefined,
            nextNudgeAt: undefined,
            lastNudgedAt: nowIso,
          },
          nowIso,
        );
      }
      if (notifySnoozedDue.length) {
        this.options.router.notifyExternalChange('snooze-wakeup');
      }
      const wokenSnoozedIds = notifySnoozedDue.map((task) => task.id);

      // Quiet hours suppress LLM wakeups (auto-wake workers, follow-ups, schedules) and phone pushes.
      if (isQuietTime(now, this.options.quietHours)) {
        return {
          skipped: 'quiet-hours',
          nudgedTaskIds: [],
          wokenSnoozedIds,
          wokenWorkerIds: [],
          skippedBusyIds: [],
          firedScheduleIds: [],
          drainedEvents: 0,
          phoneNotified: false,
        };
      }

      const skippedBusyIds: string[] = [];
      const wokenWorkerIds: string[] = [];

      // 1) Auto-wake worker snoozes (`snoozeAction === 'wake_worker'`) outside quietHours
      const workerSnoozedDue = allSnoozedDue.filter((task) => task.snoozeAction === 'wake_worker');
      for (const task of workerSnoozedDue) {
        if (this.options.router.isSessionRunning(task.sessionId)) {
          skippedBusyIds.push(task.id);
          continue;
        }
        this.options.store.updateTask(
          task.id,
          {
            snoozedUntil: undefined,
            snoozeAction: undefined,
            nextNudgeAt: undefined,
            lastNudgedAt: nowIso,
          },
          nowIso,
        );
        await this.options.router.wakeTask(task.id);
        wokenWorkerIds.push(task.id);
      }

      // 2) Follow-ups (skip busy running workers; clear one-shot nextNudgeAt instead of infinite loop)
      const openNonPaused = this.options.store
        .listTasks({ status: 'open' })
        .filter((task) => task.status !== 'paused' && task.status !== 'triage');

      const dueTasks: Task[] = [];
      for (const task of openNonPaused) {
        const reason = classifyFollowupDue(task, nowMs, cooldownMs);
        if (!reason) continue;
        if (this.options.router.isSessionRunning(task.sessionId)) {
          skippedBusyIds.push(task.id);
          continue;
        }
        dueTasks.push(task);
        this.options.store.updateTask(
          task.id,
          {
            lastNudgedAt: nowIso,
            ...(reason === 'nudge' ? { nextNudgeAt: undefined } : {}),
          },
          nowIso,
        );
        this.options.inbox.enqueue({
          dedupeKey: `followup:${task.id}:${todayKey}:${Math.floor(nowMs / cooldownMs)}`,
          kind: 'followup',
          title: `待办跟进到期：${task.title}`,
          body: `${task.deadline ? `deadline=${task.deadline} | ` : ''}最新进展：${task.summary}`,
          taskId: task.id,
          sessionId: task.sessionId,
        });
      }

      // 3) Legacy Config Schedules (preserved for backwards compatibility; GUI binds DSH native dsh-schedule)
      const firedScheduleIds: string[] = [];
      for (const rule of this.options.schedules ?? []) {
        const lastRun = this.options.inbox.lastScheduleRunDate(rule.id);
        if (!isScheduleDue(rule, now, lastRun)) continue;
        this.options.inbox.markScheduleRunDate(rule.id, todayKey);
        this.options.inbox.enqueue({
          dedupeKey: `schedule:${rule.id}:${todayKey}`,
          kind: 'schedule',
          title: `例行日程：${rule.name}`,
          body: rule.prompt,
        });
        firedScheduleIds.push(rule.id);
      }

      const drainedEvents = await this.options.router.drainInbox();
      if (
        !wokenSnoozedIds.length &&
        !wokenWorkerIds.length &&
        !dueTasks.length &&
        !firedScheduleIds.length &&
        drainedEvents === 0
      ) {
        return {
          skipped: 'nothing-due',
          nudgedTaskIds: [],
          wokenSnoozedIds: [],
          wokenWorkerIds: [],
          skippedBusyIds,
          firedScheduleIds: [],
          drainedEvents: 0,
          phoneNotified: false,
        };
      }

      let phoneNotified = false;
      if (this.options.forcePhonePushOnFollowup && dueTasks.length) {
        const push = await sendPhoneNotification(
          this.options.notify,
          {
            title: dueTasks.length === 1 ? `待办推进：${dueTasks[0]!.title}` : `${dueTasks.length} 项待办待推进`,
            body: dueTasks.map((task) => `• ${task.title}：${task.summary}`).join('\n'),
            sessionId: this.options.router.masterSessionId,
          },
          this.options.fetchImpl,
        );
        phoneNotified = push.sent;
      }

      return {
        nudgedTaskIds: dueTasks.map((task) => task.id),
        wokenSnoozedIds,
        wokenWorkerIds,
        skippedBusyIds,
        firedScheduleIds,
        drainedEvents,
        phoneNotified,
      };
    } finally {
      this.running = false;
    }
  }
}
