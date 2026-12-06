import { useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { Link } from '../lib/router';
import type { Media } from '../api/types';
import { Icon } from './Icon';
import { StatusLabel, type Tone } from './ui';

export type EventCardData = {
  eventId: string;
  href: string;
  title: string;
  startAt: string;
  cover: Media | null;
  locationLabel?: string | null;
  joined?: number;
  capacity?: number;
  restrictionLabel?: string | null;
  womenOnly?: boolean;
  muted?: boolean;
};

type EventCardProps = {
  data: EventCardData;
  /** Label on the ticket stub (seats left, "Мест нет", "Вы идёте"…). */
  stubStatus?: { label: string; tone: Tone } | null;
  /** Saved state; undefined hides the bookmark. */
  saved?: boolean;
  onToggleSave?: () => Promise<void> | void;
  /** Row under the card (status chips, chat, actions). */
  footer?: ReactNode;
};

/** Product/Shared/EventCard v4 "ticket": photo, time, title, place, seats, bookmark, perforation and stub. */
export function EventCard({ data, stubStatus, saved, onToggleSave, footer }: EventCardProps) {
  const { t, fmt } = useI18n();
  const [busy, setBusy] = useState(false);
  const stub = fmt.stub(data.startAt);

  const toggle = async () => {
    if (!onToggleSave || busy) return;
    setBusy(true);
    try {
      await onToggleSave();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="event-card-wrap">
      <article className={`event-card${data.muted ? ' event-card--muted' : ''}`}>
        <div className="event-card__main">
          <div className="event-card__media">
            {data.cover?.url ? <img src={data.cover.url} alt={data.cover.alt_text ?? ''} loading="lazy" /> : <CoverPlaceholder seed={data.eventId} />}
          </div>
          <div className="event-card__body">
            <p className="t-title-small">{fmt.cardWhen(data.startAt)}</p>
            <h3 className="t-title-medium event-card__title">
              <Link to={data.href}>{data.title}</Link>
              {data.womenOnly && (
                <span title={t.card.womenOnly} style={{ color: '#d81b60', marginLeft: 4, verticalAlign: 'middle', display: 'inline-flex' }}>
                  <Icon name="venus" size={16} aria-label={t.card.womenOnly} />
                </span>
              )}
            </h3>
            {data.locationLabel && (
              <p className="t-body-small event-card__meta">
                <Icon name="mapPin" size={16} />
                <span>{data.locationLabel}</span>
              </p>
            )}
            {data.capacity !== undefined && data.joined !== undefined && (
              <p className="t-body-small event-card__meta">
                <Icon name="person" size={16} />
                <span>{t.card.seats(data.joined, data.capacity)}</span>
              </p>
            )}
            {data.restrictionLabel && !data.womenOnly && (
              <p className="t-body-small event-card__meta">
                <Icon name="info" size={16} />
                <span>{data.restrictionLabel}</span>
              </p>
            )}
          </div>
          {saved !== undefined && (
            <button
              type="button"
              className="icon-btn event-card__save"
              aria-pressed={saved}
              aria-label={saved ? t.card.unsave : t.card.save}
              onClick={toggle}
              disabled={busy}
            >
              <Icon name="bookmark" filled={saved} />
            </button>
          )}
        </div>
        <div className="event-card__perforation" aria-hidden="true">
          <span className="event-card__dashes" />
          <span className="event-card__notch event-card__notch--left" />
          <span className="event-card__notch event-card__notch--right" />
        </div>
        <div className="event-card__stub">
          <span className="event-card__date">
            <span className="event-card__date-day">{stub.day}</span>
            <span className="event-card__date-month">{stub.month}</span>
            <span className="event-card__date-weekday">{stub.weekday}</span>
          </span>
          <span className="event-card__stub-space" />
          {stubStatus && <StatusLabel tone={stubStatus.tone}>{stubStatus.label}</StatusLabel>}
        </div>
      </article>
      {footer && <div className="event-card__actions">{footer}</div>}
    </div>
  );
}

/** Neutral cover when the event has no photo: soft mountains in the brand colours. */
export function CoverPlaceholder({ seed }: { seed: string }) {
  const hue = Array.from(seed).reduce((a, c) => a + c.charCodeAt(0), 0) % 3;
  const colors = [
    ['#ece6fb', '#5726d2'],
    ['#fff3df', '#ffb84d'],
    ['#ececec', '#7b7b7b'],
  ][hue];
  return (
    <svg viewBox="0 0 96 96" preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden="true">
      <rect width="96" height="96" fill={colors[0]} />
      <path d="M0 80 30 42l16 18 14-14 36 34v16H0Z" fill={colors[1]} opacity="0.85" />
      <circle cx="70" cy="26" r="8" fill="#fafafa" opacity="0.9" />
    </svg>
  );
}
