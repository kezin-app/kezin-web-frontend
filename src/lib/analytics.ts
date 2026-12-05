// Anonymous, aggregated analytics (BRQ-14 S4, R10, R11).
// Only the event name, the hour, the platform and non-identifying parameters are sent —
// no user, device or session identifiers, no cookies. Events go only to Kezin's backend
// (no third-party SDK). If sending fails the events are dropped; nothing else depends on it.
import { sendAnalytics, type AnalyticsEvent } from '../api/endpoints';
import type { AnalyticsName } from '../api/types';
import { config } from './config';
import { isServer } from './ssr';

const queue = new Map<string, AnalyticsEvent>();
let timer: ReturnType<typeof setTimeout> | null = null;

function currentHour(): string {
  const d = new Date();
  d.setUTCMinutes(0, 0, 0);
  return d.toISOString();
}

export function track(name: AnalyticsName, params: { screen?: string; category_id?: string | null; event_type?: 'public' | 'private' } = {}): void {
  if (isServer) return;
  const hour = currentHour();
  const key = [name, hour, params.screen ?? '', params.category_id ?? '', params.event_type ?? ''].join('|');
  const existing = queue.get(key);
  if (existing) existing.count += 1;
  else queue.set(key, { name, hour, ...params, count: 1 });
  timer ??= setTimeout(flush, 10_000);
}

export function flush(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  if (queue.size === 0) return;
  const events = [...queue.values()];
  queue.clear();
  if (!config.useMocks && document.visibilityState === 'hidden' && navigator.sendBeacon) {
    const blob = new Blob([JSON.stringify({ events })], { type: 'application/json' });
    navigator.sendBeacon(`${config.apiBaseUrl}/v1/analytics/events`, blob);
    return;
  }
  sendAnalytics(events).catch(() => undefined); // dropped on failure (BRQ-14 A9)
}

if (!isServer) {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });
}
