/**
 * The join a guest started before signing in (BRQ-12 S1 step 4, BR-006): after sign-in the
 * visitor returns to the event and confirms it with one tap. Kept in sessionStorage for 30 min.
 */
const KEY = 'kezin.pendingJoin';
const TTL_MS = 30 * 60 * 1000;

type PendingJoin = { eventId: string; at: number };

export function savePendingJoin(eventId: string) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ eventId, at: Date.now() } satisfies PendingJoin));
  } catch {
    /* ignore */
  }
}

export function takePendingJoin(eventId: string): boolean {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return false;
    const value = JSON.parse(raw) as PendingJoin;
    if (value.eventId !== eventId) return false;
    sessionStorage.removeItem(KEY);
    return Date.now() - value.at < TTL_MS;
  } catch {
    return false;
  }
}
