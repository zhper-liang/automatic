import type { NotifyConfig, QuietHoursConfig } from './types.ts';

function parseClockMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return hour * 60 + minute;
}

/** Returns true if `now` falls inside the configured do-not-disturb window (local time). */
export function isQuietTime(now: Date, quietHours?: QuietHoursConfig): boolean {
  if (!quietHours) return false;
  const start = parseClockMinutes(quietHours.start);
  const end = parseClockMinutes(quietHours.end);
  if (start === null || end === null || start === end) return false;

  const current = now.getHours() * 60 + now.getMinutes();
  // Overnight window, e.g. 23:00 -> 08:30
  if (start > end) {
    return current >= start || current < end;
  }
  // Same-day window, e.g. 13:00 -> 14:30
  return current >= start && current < end;
}

export interface NotificationPayload {
  title: string;
  body: string;
  sessionId?: string;
}

/**
 * Sends a lightweight mobile push notification via Bark, ntfy, Feishu bot, or generic JSON webhook.
 * Never throws on network errors so background heartbeat loops keep running cleanly.
 */
export async function sendPhoneNotification(
  config: NotifyConfig | undefined,
  payload: NotificationPayload,
  fetchImpl: typeof fetch = fetch,
): Promise<{ sent: boolean; reason?: string }> {
  if (!config?.url) return { sent: false, reason: 'not-configured' };

  const clickUrl =
    config.webBaseUrl && payload.sessionId
      ? `${config.webBaseUrl.replace(/\/+$/, '')}/sessions/${encodeURIComponent(payload.sessionId)}`
      : undefined;

  const headers: Record<string, string> = {};
  if (config.token) headers.Authorization = `Bearer ${config.token}`;

  try {
    let response: Response;
    if (config.provider === 'bark') {
      response = await fetchImpl(config.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          title: payload.title,
          body: payload.body,
          ...(clickUrl ? { url: clickUrl } : {}),
        }),
      });
    } else if (config.provider === 'ntfy') {
      response = await fetchImpl(config.url, {
        method: 'POST',
        headers: {
          Title: payload.title,
          ...(clickUrl ? { Click: clickUrl } : {}),
          ...headers,
        },
        body: payload.body,
      });
    } else if (config.provider === 'feishu') {
      const text = clickUrl
        ? `${payload.title}\n${payload.body}\n会话链接：${clickUrl}`
        : `${payload.title}\n${payload.body}`;
      response = await fetchImpl(config.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ msg_type: 'text', content: { text } }),
      });
    } else {
      response = await fetchImpl(config.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ ...payload, clickUrl }),
      });
    }

    return response.ok
      ? { sent: true }
      : { sent: false, reason: `http-${response.status}` };
  } catch (error) {
    return { sent: false, reason: error instanceof Error ? error.message : String(error) };
  }
}
