// Event card for lists and parts of the event page.
// Participant names and avatars are never shown on the web — only counts (BRQ-12 R1).
import type { EventCard as EventCardData, OrganizerSummary } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n';
import { useEffect, useState, type ReactNode } from 'react';
import { setSaved } from '../api/endpoints';
import { Link, navigate, useLocation } from '../lib/router';
import { useSnackbar } from './Feedback';
import { useHandoff } from './Handoff';
import { Icon } from './Icon';
import { Avatar, Chip } from './ui';

/** Gradient "mountains" placeholder, like the app's cover art when there is no photo. */
export function CoverArt({ seed, className = '' }: { seed: string; className?: string }) {
  const hue = [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <svg className={`cover-art ${className}`} viewBox="0 0 96 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`g-${seed}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F4F4F4" />
          <stop offset="1" stopColor="#2B2B2B" />
        </linearGradient>
      </defs>
      <rect width="96" height="120" fill={`url(#g-${seed})`} />
      <path d="M0 70 L24 44 L44 66 L64 38 L96 72" fill="none" stroke="#7B7B7B" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <path d="M0 96 L28 72 L50 88 L96 60" fill="none" stroke={`hsl(${hue} 70% 45%)`} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      <circle cx="50" cy="88" r="2" fill={`hsl(${hue} 70% 45%)`} />
    </svg>
  );
}

export function SeatsLine({ seatsLeft, isFull }: { seatsLeft: number; isFull: boolean }) {
  const { t, tp } = useI18n();
  // Same tones as the app's EventCard: seats left — Warning, full — Neutral.
  return isFull ? <Chip tone="neutral">{t('cardFull')}</Chip> : <Chip tone="warning">{tp('seatsLeft', seatsLeft)}</Chip>;
}

/** Bookmark on the card (Figma: 48 px round button, Surface). Guest → sign-in; signed-in → PUT/DELETE /saved. */
function SaveButton({ eventId, initial }: { eventId: string; initial: boolean }) {
  const { t, path } = useI18n();
  const { signedIn } = useAuth();
  const { href } = useLocation();
  const snack = useSnackbar();
  const [saved, setSavedState] = useState(initial);
  useEffect(() => setSavedState(initial), [initial]);
  const toggle = async () => {
    if (!signedIn) {
      navigate(`${path('/sign-in')}?next=${encodeURIComponent(href)}`);
      return;
    }
    const next = !saved;
    setSavedState(next);
    try {
      await setSaved(eventId, next);
    } catch {
      setSavedState(!next);
      snack(t('errorTitle'));
    }
  };
  return (
    <button type="button" className="icon-btn save-btn" aria-pressed={saved} aria-label={saved ? t('unsave') : t('save')} onClick={toggle}>
      <Icon name={saved ? 'bookmark_filled' : 'bookmark'} size={24} />
    </button>
  );
}

/**
 * Product/Shared/EventCard — a "ticket" (Figma 20 · BRQ-12): media 96, date · time, title (2 lines),
 * place, «8 из 12», save button; perforation; stub with day, MONTH, WEEKDAY (Brand) and the status label.
 */
export function EventCard({ event, statusOverride }: { event: EventCardData; statusOverride?: ReactNode }) {
  const { t, path, cardDate, time, stub } = useI18n();
  const status = event.viewer?.participation_status;
  const cancelled = event.state === 'cancelled';
  const parts = stub(event.start_at);

  const statusLabel =
    statusOverride ??
    (cancelled ? (
      <Chip tone="error">{t('statusCancelled')}</Chip>
    ) : status === 'going' ? (
      <Chip tone="success">{t('cardGoing')}</Chip>
    ) : status === 'pending' ? (
      <Chip tone="info">{t('cardRequested')}</Chip>
    ) : event.viewer?.waitlist_position ? (
      <Chip tone="warning">{t('waitlistOrd', { position: event.viewer.waitlist_position })}</Chip>
    ) : (
      <SeatsLine seatsLeft={event.seats_left} isFull={event.is_full} />
    ));

  return (
    <article className={`event-card${cancelled ? ' is-cancelled' : ''}`}>
      <Link to={path(`/e/${event.event_id}`)} className="event-card__link" aria-label={cancelled ? `${t('eventCancelled')}. ${event.title}` : undefined}>
        <div className="event-card__main">
          <div className="event-card__media">
            {event.cover ? <img src={event.cover.url} alt={event.cover.alt_text ?? ''} loading="lazy" /> : <CoverArt seed={event.event_id} />}
          </div>
          <div className="event-card__body">
            <p className="event-card__when">
              {cardDate(event.start_at)} · {time(event.start_at)}
            </p>
            <h3 className="event-card__title">{event.title}</h3>
            <p className="meta">
              <Icon name="map_pin" size={16} />
              <span>
                {event.district ? `${event.district.name} · ` : ''}
                {event.location_label}
              </span>
            </p>
            <p className="meta">
              <Icon name="person" size={16} />
              <span>{t('countOf', { joined: event.joined_count, capacity: event.capacity })}</span>
            </p>
          </div>
        </div>
        <div className="perforation" aria-hidden="true">
          <span />
        </div>
        <div className="stub">
          <span className="stub__date">
            <span className="stub__day">{parts.day}</span> <span className="stub__month">{parts.month}</span>{' '}
            <span className="stub__weekday">{parts.weekday}</span>
          </span>
          {statusLabel}
        </div>
      </Link>
      <SaveButton eventId={event.event_id} initial={!!event.viewer?.is_saved} />
    </article>
  );
}

/**
 * Organizer name, avatar and public stats (BRQ-12 S1 step 1, BRQ-02 R3, R15).
 * A guest who taps it sees the registration wall (AC13). Signed-in users open profiles in the app.
 */
export function OrganizerBlock({ organizer }: { organizer: OrganizerSummary }) {
  const { t, tp, path } = useI18n();
  const { signedIn } = useAuth();
  const handoff = useHandoff();
  const deleted = organizer.person.is_deleted;
  const name = deleted ? t('organizerDeleted') : organizer.person.display_name;
  const rate = organizer.attendance_rate_percent;

  const stats = deleted
    ? t('statsUnavailable')
    : [
        tp('orgCreatedP', organizer.events_created),
        tp('orgAttendedP', organizer.events_attended),
        t('organizerAttendance', { rate: rate === null ? t('organizerRateNone') : `${rate} %` }),
        organizer.cancellations_90d !== null ? tp('orgCancelsP', organizer.cancellations_90d) : null,
      ]
        .filter(Boolean)
        .join(' · ');

  const content = (
    <>
      <Avatar name={deleted ? t('organizerDeleted') : name} media={deleted ? null : organizer.person.avatar} size={40} />
      <span className="organizer__text">
        <span className="organizer__name">
          {t('authorOf', { name })}
          {organizer.is_commercial && (
            <>
              {' '}
              <Chip tone="info">{t('commercial')}</Chip>
            </>
          )}
        </span>
        <span className="organizer__stats">{stats}</span>
      </span>
    </>
  );

  if (deleted) return <div className="organizer">{content}</div>;
  // A guest who taps the organizer gets the registration wall, never profile data (BRQ-12 AC13, A12).
  if (!signedIn) {
    return (
      <Link className="organizer" to={path(`/u/${organizer.person.user_id}`)}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" className="organizer" onClick={() => handoff({ reason: 'generic', appPath: `user/${organizer.person.user_id}` })}>
      {content}
    </button>
  );
}
