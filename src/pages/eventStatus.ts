import type { FeedItem, PlanItem } from '../api/types';
import type { Tone } from '../components/ui';
import type { Dict } from '../i18n/ru';

type Stub = { label: string; tone: Tone } | null;

/** Ticket stub label of a feed card: state, own participation, then seats. */
export function stubStatusForFeed(item: FeedItem, t: Dict): Stub {
  if (item.state === 'cancelled') return { label: t.card.cancelled, tone: 'error' };
  if (item.state === 'completed') return { label: t.card.ended, tone: 'neutral' };
  const status = item.viewer?.participation_status;
  if (status === 'going') return { label: t.card.going, tone: 'outlined' };
  if (status === 'pending') return { label: t.card.pending, tone: 'info' };
  if (item.viewer?.waitlist_position) return { label: t.card.waitlist(item.viewer.waitlist_position), tone: 'warning' };
  if (item.is_full || item.seats_left <= 0) return { label: t.card.full, tone: 'neutral' };
  return { label: t.card.seatsLeft(item.seats_left), tone: item.seats_left <= 5 ? 'warning' : 'neutral' };
}

/** Ticket stub label of a My events card (statuses as in the app, BRQ-08 S1). */
export function stubStatusForPlan(item: PlanItem, t: Dict): Stub {
  if (item.event.state === 'cancelled') return { label: t.card.cancelled, tone: 'error' };
  if (item.role === 'organizer') return { label: t.card.organizer, tone: 'info' };
  switch (item.participation_status) {
    case 'going':
      return { label: t.card.going, tone: 'outlined' };
    case 'waitlisted':
      return { label: t.card.waitlist(item.waitlist_position), tone: 'warning' };
    case 'pending':
      return { label: t.card.pending, tone: 'info' };
    case 'attended':
      return { label: t.card.attended, tone: 'success' };
    case 'missed':
      return { label: t.card.missed, tone: 'neutral' };
    case 'unrecorded':
      return { label: t.card.unrecorded, tone: 'neutral' };
    default:
      return item.event.state === 'completed' ? { label: t.card.ended, tone: 'neutral' } : null;
  }
}
