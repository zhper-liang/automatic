/** Browser-safe subset of dsh-schedule's catalog & human-friendly RRULE/timing utilities. */
export type ScheduleTarget =
  | { kind: 'session'; sessionId: string }
  | { kind: 'new_once'; sessionId: string; create: { cwd?: string } }
  | { kind: 'new'; create: { cwd?: string } };

interface ScheduleEntry {
  id: string;
  title: string;
  prompt: string;
  scheduledAt: string;
  status: 'active' | 'paused' | 'ended';
  target: ScheduleTarget;
  createdAt?: string;
  updatedAt?: string;
  executionActive?: boolean;
  lastDelivery?: { scheduledAt: string; deliveredAt: string; targetSessionId: string };
}

export type NativeSchedule = ScheduleEntry & (
  | { kind: 'after'; afterSeconds: number }
  | { kind: 'at' }
  | { kind: 'every'; everySeconds: number }
  | { kind: 'daily'; time: string; timeZone: string }
  | { kind: 'weekly'; time: string; timeZone: string; weekdays: number[] }
  | { kind: 'cron'; expression: string; timeZone: string }
  | { kind: 'rrule'; rrule: string }
);

export const WEEKDAY_LABELS = [
  { num: 1, code: 'MO', label: '一' },
  { num: 2, code: 'TU', label: '二' },
  { num: 3, code: 'WE', label: '三' },
  { num: 4, code: 'TH', label: '四' },
  { num: 5, code: 'FR', label: '五' },
  { num: 6, code: 'SA', label: '六' },
  { num: 7, code: 'SU', label: '日' },
] as const;

export const COMMON_TIMEZONES = [
  { value: 'Asia/Shanghai', label: 'UTC+08:00 · 中国标准时间 (Asia/Shanghai)' },
  { value: 'Asia/Tokyo', label: 'UTC+09:00 · 日本标准时间 (Asia/Tokyo)' },
  { value: 'Asia/Singapore', label: 'UTC+08:00 · 新加坡时间 (Asia/Singapore)' },
  { value: 'UTC', label: 'UTC+00:00 · 协调世界时 (UTC)' },
  { value: 'America/New_York', label: 'America/New_York' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles' },
  { value: 'Europe/London', label: 'Europe/London' },
] as const;

export type ScheduleFrequencyKind =
  | 'once'
  | 'minutely'
  | 'hourly'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'cron'
  | 'rrule';

export interface ParsedRruleInfo {
  kind: ScheduleFrequencyKind;
  timeZone?: string;
  date?: string; // YYYY-MM-DD
  time?: string; // HH:MM:SS
  interval: number;
  weekdays: number[];
  monthDay?: number;
  raw: string;
}

const BYDAY_TO_NUM: Record<string, number> = {
  MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 7,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function parseRrule(rruleText: string): ParsedRruleInfo {
  const normalized = rruleText.replace(/\r\n/g, '\n').trim();
  const dtMatch = /DTSTART(?:;TZID=([^:\s]+))?:(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?/i.exec(normalized);
  const timeZone = dtMatch?.[1];
  const date = dtMatch ? `${dtMatch[2]}-${dtMatch[3]}-${dtMatch[4]}` : undefined;
  let time = dtMatch ? `${dtMatch[5]}:${dtMatch[6]}:${dtMatch[7]}` : undefined;

  const ruleMatch = /RRULE:([^\s\n]+)/i.exec(normalized);
  const fields = new Map<string, string>();
  if (ruleMatch?.[1]) {
    for (const part of ruleMatch[1].split(';')) {
      const idx = part.indexOf('=');
      if (idx > 0) {
        fields.set(part.slice(0, idx).toUpperCase(), part.slice(idx + 1).toUpperCase());
      }
    }
  }

  const freq = fields.get('FREQ');
  const count = fields.get('COUNT');
  const interval = Math.max(1, Number.parseInt(fields.get('INTERVAL') ?? '1', 10) || 1);
  const byHour = fields.get('BYHOUR');
  const byMinute = fields.get('BYMINUTE');
  if (byHour && /^\d{1,2}$/.test(byHour)) {
    const min = byMinute && /^\d{1,2}$/.test(byMinute) ? pad2(Number(byMinute)) : (time?.slice(3, 5) ?? '00');
    time = `${pad2(Number(byHour))}:${min}:00`;
  }

  const weekdays = (fields.get('BYDAY') ?? '')
    .split(',')
    .map((code) => BYDAY_TO_NUM[code.trim()])
    .filter((n): n is number => typeof n === 'number')
    .sort((a, b) => a - b);

  const monthDayRaw = fields.get('BYMONTHDAY');
  const monthDay = monthDayRaw && /^\d{1,2}$/.test(monthDayRaw)
    ? Math.max(1, Math.min(31, Number(monthDayRaw)))
    : date
      ? Number(date.slice(8, 10))
      : undefined;

  if (count === '1' && freq === 'DAILY') {
    return { kind: 'once', timeZone, date, time, interval: 1, weekdays: [], raw: normalized };
  }
  if (fields.has('COUNT') || fields.has('UNTIL')) {
    return { kind: 'rrule', timeZone, date, time, interval, weekdays, monthDay, raw: normalized };
  }
  if (freq === 'MINUTELY') {
    return { kind: 'minutely', timeZone, date, time, interval, weekdays: [], raw: normalized };
  }
  if (freq === 'HOURLY') {
    return { kind: 'hourly', timeZone, date, time, interval, weekdays: [], raw: normalized };
  }
  if (freq === 'DAILY') {
    return { kind: 'daily', timeZone, date, time, interval, weekdays: [], raw: normalized };
  }
  if (freq === 'WEEKLY') {
    return { kind: 'weekly', timeZone, date, time, interval, weekdays: weekdays.length ? weekdays : [1], raw: normalized };
  }
  if (freq === 'MONTHLY') {
    return { kind: 'monthly', timeZone, date, time, interval, weekdays: [], monthDay: monthDay ?? 1, raw: normalized };
  }
  return { kind: 'rrule', timeZone, date, time, interval, weekdays, monthDay, raw: normalized };
}

export function isOneShotSchedule(item: NativeSchedule): boolean {
  if (item.kind === 'at' || item.kind === 'after') return true;
  if (item.kind === 'rrule') return parseRrule(item.rrule).kind === 'once';
  return false;
}

export function formatScheduleRule(item: NativeSchedule): string {
  const duration = (seconds: number) => {
    if (seconds >= 3600 && seconds % 3600 === 0) return `${seconds / 3600} 小时`;
    if (seconds % 60 === 0) return `${seconds / 60} 分钟`;
    return `${seconds} 秒`;
  };
  switch (item.kind) {
    case 'daily':
      return `每天 ${item.time.slice(0, 5)}`;
    case 'weekly': {
      const days = item.weekdays.map((d) => WEEKDAY_LABELS[d - 1]?.label ?? String(d)).join('、');
      return `每周${days} ${item.time.slice(0, 5)}`;
    }
    case 'every':
      return `每 ${duration(item.everySeconds)}`;
    case 'after':
      return `${duration(item.afterSeconds)}后（仅一次）`;
    case 'at':
      return '仅一次';
    case 'cron':
      return `Cron: ${item.expression}`;
    case 'rrule': {
      const parsed = parseRrule(item.rrule);
      const clock = parsed.time ? ` ${parsed.time.slice(0, 5)}` : '';
      switch (parsed.kind) {
        case 'once':
          return '仅一次';
        case 'minutely':
          return parsed.interval === 1 ? '每分钟' : `每 ${parsed.interval} 分钟`;
        case 'hourly':
          return parsed.interval === 1 ? '每小时' : `每 ${parsed.interval} 小时`;
        case 'daily':
          return `${parsed.interval === 1 ? '每天' : `每 ${parsed.interval} 天`}${clock}`;
        case 'weekly': {
          const days = parsed.weekdays.map((d) => WEEKDAY_LABELS[d - 1]?.label ?? String(d)).join('、');
          const prefix = parsed.interval === 1 ? '每周' : `每 ${parsed.interval} 周`;
          return `${prefix}${days}${clock}`;
        }
        case 'monthly': {
          const prefix = parsed.interval === 1 ? '每月' : `每 ${parsed.interval} 个月`;
          return `${prefix} ${parsed.monthDay ?? 1} 日${clock}`;
        }
        default:
          return parsed.raw.replace(/\s+/g, ' ');
      }
    }
  }
}

/** Formats an ISO instant into DSH native style, e.g. `12月5日 12:00 (13小时后)`. */
export function formatRelativeScheduleTime(iso?: string, nowMs = Date.now()): string {
  if (!iso) return '';
  const d = new Date(iso);
  const ts = d.getTime();
  if (!Number.isFinite(ts)) return iso;
  const datePart = `${d.getMonth() + 1}月${d.getDate()}日 ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const diffMs = ts - nowMs;
  if (diffMs <= -60_000) {
    const minsAgo = Math.round(Math.abs(diffMs) / 60_000);
    if (minsAgo < 60) return `${datePart} (${minsAgo}分钟前)`;
    const hrsAgo = Math.round(minsAgo / 60);
    if (hrsAgo < 48) return `${datePart} (${hrsAgo}小时前)`;
    return `${datePart} (${Math.round(hrsAgo / 24)}天前)`;
  }
  if (diffMs < 60_000) return `${datePart} (即将执行)`;
  const mins = Math.round(diffMs / 60_000);
  if (mins < 60) return `${datePart} (${mins}分钟后)`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${datePart} (${hrs}小时后)`;
  const days = Math.round(hrs / 24);
  return `${datePart} (${days}天后)`;
}

export interface ScheduleFormDraft {
  frequency: ScheduleFrequencyKind;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM or HH:MM:SS
  timeZone: string;
  interval: number;
  weekdays: number[];
  monthDay: number;
  cronExpr: string;
  rruleText: string;
}

export function defaultScheduleFormDraft(now = new Date()): ScheduleFormDraft {
  const next = new Date(now.getTime() + 60 * 60 * 1000);
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai';
  return {
    frequency: 'once',
    date: `${next.getFullYear()}-${pad2(next.getMonth() + 1)}-${pad2(next.getDate())}`,
    time: `${pad2(next.getHours())}:${pad2(next.getMinutes())}:00`,
    timeZone: localTz,
    interval: 1,
    weekdays: [1, 2, 3, 4, 5],
    monthDay: next.getDate(),
    cronExpr: '0 9 * * 1-5',
    rruleText: '',
  };
}

export function zonedReminderIso({ date, time, timeZone }: Pick<ScheduleFormDraft, 'date' | 'time' | 'timeZone'>): string {
  const local = date + 'T' + (time.length === 5 ? time + ':00' : time);
  const wallTime = Date.parse(local + 'Z');
  if (!Number.isFinite(wallTime) || new Date(wallTime).toISOString().slice(0, 19) !== local) {
    throw new Error('请选择有效的到期日期时间');
  }
  const clock = new Intl.DateTimeFormat('en-US', {
    timeZone, timeZoneName: 'longOffset', hour: '2-digit',
  });
  // Try the offsets on either side of a clock change. The earlier instant wins on overlap.
  const offsetAt = (instant: number) => {
    const zone = clock.formatToParts(instant).find(part => part.type === 'timeZoneName')!.value;
    if (zone === 'GMT') return 0;
    const [hours, minutes, seconds = 0] = zone.slice(4).split(':').map(Number);
    return (zone[3] === '-' ? -1 : 1) * (hours * 3600 + minutes * 60 + seconds) * 1000;
  };
  for (const sample of [wallTime - 86_400_000, wallTime + 86_400_000]) {
    const instant = wallTime - offsetAt(sample);
    if (instant + offsetAt(instant) === wallTime) return new Date(instant).toISOString();
  }
  throw new Error('该时间在所选时区不存在，请调整到期时间');
}

export function scheduleToFormDraft(item: NativeSchedule): ScheduleFormDraft {
  const base = defaultScheduleFormDraft();
  const scheduled = new Date(item.scheduledAt);
  if (Number.isFinite(scheduled.getTime())) {
    base.date = `${scheduled.getFullYear()}-${pad2(scheduled.getMonth() + 1)}-${pad2(scheduled.getDate())}`;
    base.time = `${pad2(scheduled.getHours())}:${pad2(scheduled.getMinutes())}:${pad2(scheduled.getSeconds())}`;
    base.monthDay = scheduled.getDate();
  }
  switch (item.kind) {
    case 'at':
    case 'after':
      return { ...base, frequency: 'once' };
    case 'every':
      if (item.everySeconds >= 3600 && item.everySeconds % 3600 === 0) {
        return { ...base, frequency: 'hourly', interval: Math.max(1, item.everySeconds / 3600) };
      }
      return { ...base, frequency: 'minutely', interval: Math.max(1, Math.round(item.everySeconds / 60)) };
    case 'daily':
      return { ...base, frequency: 'daily', time: item.time, timeZone: item.timeZone || base.timeZone };
    case 'weekly':
      return {
        ...base,
        frequency: 'weekly',
        time: item.time,
        timeZone: item.timeZone || base.timeZone,
        weekdays: item.weekdays.length ? [...item.weekdays] : [1, 2, 3, 4, 5],
      };
    case 'cron':
      return { ...base, frequency: 'cron', cronExpr: item.expression, timeZone: item.timeZone || base.timeZone };
    case 'rrule': {
      const parsed = parseRrule(item.rrule);
      const draft = {
        ...base,
        frequency: parsed.kind,
        date: parsed.date || base.date,
        time: parsed.time || base.time,
        timeZone: parsed.timeZone || base.timeZone,
        interval: parsed.interval,
        weekdays: parsed.weekdays.length ? parsed.weekdays : base.weekdays,
        monthDay: parsed.monthDay ?? base.monthDay,
        rruleText: item.rrule,
      };
      // Use the raw editor when the simplified form would change the stored rule.
      if (buildScheduleTimingPayload(draft).timing.rrule !== parsed.raw) draft.frequency = 'rrule';
      return draft;
    }
  }
}

export function buildScheduleTimingPayload(draft: ScheduleFormDraft): {
  timing: Record<string, unknown>;
  mode: 'once' | 'recurring';
  summary: string;
} {
  const timeZone = draft.timeZone.trim() || 'Asia/Shanghai';
  const rawTime = draft.time.trim() || '09:00:00';
  const normalizedTime = rawTime.length === 5 ? `${rawTime}:00` : rawTime.slice(0, 8);
  const shortClock = normalizedTime.slice(0, 5);
  const interval = Math.max(1, Math.round(draft.interval || 1));

  if (draft.frequency === 'once') {
    const date = draft.date.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error('请选择有效的运行日期');
    }
    return {
      mode: 'once',
      timing: {
        kind: 'at',
        at: { date, time: normalizedTime, time_zone: timeZone },
      },
      summary: `仅一次 · ${date.slice(5)} ${shortClock}`,
    };
  }
  if (draft.frequency === 'minutely') {
    return {
      mode: 'recurring',
      timing: { kind: 'every', every_seconds: interval * 60 },
      summary: interval === 1 ? '每分钟' : `每 ${interval} 分钟`,
    };
  }
  if (draft.frequency === 'hourly') {
    return {
      mode: 'recurring',
      timing: { kind: 'every', every_seconds: interval * 3600 },
      summary: interval === 1 ? '每小时' : `每 ${interval} 小时`,
    };
  }
  if (draft.frequency === 'daily') {
    if (interval > 1) {
      const compactDate = (draft.date || '2026-01-01').replace(/-/g, '');
      const compactTime = normalizedTime.replace(/:/g, '');
      return {
        mode: 'recurring',
        timing: {
          kind: 'rrule',
          rrule: `DTSTART;TZID=${timeZone}:${compactDate}T${compactTime}\nRRULE:FREQ=DAILY;INTERVAL=${interval}`,
        },
        summary: `每 ${interval} 天 ${shortClock}`,
      };
    }
    return {
      mode: 'recurring',
      timing: { kind: 'daily', daily: { time: normalizedTime, time_zone: timeZone } },
      summary: `每天 ${shortClock}`,
    };
  }
  if (draft.frequency === 'weekly') {
    const days = draft.weekdays.length ? [...draft.weekdays].sort((a, b) => a - b) : [1, 2, 3, 4, 5];
    const labels = days.map((d) => WEEKDAY_LABELS.find((w) => w.num === d)?.label ?? String(d)).join('、');
    if (interval > 1) {
      const byDay = days.map((d) => WEEKDAY_LABELS.find((w) => w.num === d)?.code ?? 'MO').join(',');
      const compactDate = (draft.date || '2026-01-01').replace(/-/g, '');
      const compactTime = normalizedTime.replace(/:/g, '');
      return {
        mode: 'recurring',
        timing: {
          kind: 'rrule',
          rrule: `DTSTART;TZID=${timeZone}:${compactDate}T${compactTime}\nRRULE:FREQ=WEEKLY;INTERVAL=${interval};BYDAY=${byDay}`,
        },
        summary: `每 ${interval} 周${labels} ${shortClock}`,
      };
    }
    return {
      mode: 'recurring',
      timing: { kind: 'weekly', weekly: { time: normalizedTime, time_zone: timeZone, weekdays: days } },
      summary: `每周${labels} ${shortClock}`,
    };
  }
  if (draft.frequency === 'monthly') {
    const day = Math.max(1, Math.min(31, Math.round(draft.monthDay || 1)));
    const start = new Date(draft.date + 'T00:00:00Z');
    if (!Number.isFinite(start.getTime())) throw new Error('请选择有效的运行日期');
    if (day < start.getUTCDate()) start.setUTCMonth(start.getUTCMonth() + 1, 1);
    start.setUTCDate(day);
    // A missing day rolls into the following month, which can accommodate it.
    if (start.getUTCDate() !== day) start.setUTCDate(day);
    const compactDate = start.toISOString().slice(0, 10).replace(/-/g, '');
    const compactTime = normalizedTime.replace(/:/g, '');
    return {
      mode: 'recurring',
      timing: {
        kind: 'rrule',
        rrule: `DTSTART;TZID=${timeZone}:${compactDate}T${compactTime}\nRRULE:FREQ=MONTHLY;INTERVAL=${interval};BYMONTHDAY=${day}`,
      },
      summary: `${interval === 1 ? '每月' : `每 ${interval} 个月`} ${day} 日 ${shortClock}`,
    };
  }
  if (draft.frequency === 'cron') {
    const expr = draft.cronExpr.trim() || '0 9 * * 1-5';
    return {
      mode: 'recurring',
      timing: { kind: 'cron', cron: { expression: expr, time_zone: timeZone } },
      summary: `Cron: ${expr}`,
    };
  }
  const raw = draft.rruleText.trim();
  if (!raw) throw new Error('请输入有效的 RRULE 规则');
  return {
    mode: parseRrule(raw).kind === 'once' ? 'once' : 'recurring',
    timing: { kind: 'rrule', rrule: raw },
    summary: formatScheduleRule({
      id: '', title: '', prompt: '', scheduledAt: '', status: 'active', target: { kind: 'new', create: {} },
      kind: 'rrule', rrule: raw,
    }),
  };
}
