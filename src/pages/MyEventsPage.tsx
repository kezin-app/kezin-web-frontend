// My events — read-only (BRQ-12 S6.1, AC16). URL: /{lang}/my-events?tab=past
import { getPlans } from '../api/endpoints';
import type { PlanItem } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { CoverArt } from '../components/EventParts';
import { useHandoff } from '../components/Handoff';
import { Icon } from '../components/Icon';
import { RegistrationWall } from '../components/RegistrationWall';
import { Chip, ErrorState, StateView } from '../components/ui';
import { SkeletonCards, SkeletonList } from '../components/Feedback';
import { config } from '../lib/config';
import { markPrivatePage } from '../lib/ssr';
import { useI18n } from '../i18n';
import { useMeta, useQuery } from '../lib/hooks';
import { Link, useLocation } from '../lib/router';

export function MyEventsPage() {
  const { signedIn, ready } = useAuth();
  const { t } = useI18n();
  markPrivatePage();
  useMeta({ title: t('myEventsTitle'), noindex: true }); // R4, R13 // R13: never in a shared cache
  if (!ready) return <SkeletonList />;
  if (!signedIn) return <RegistrationWall section="myEvents" />; // A14
  return <MyEvents />;
}

function MyEvents() {
  const { t, path, lang } = useI18n();
  const { search } = useLocation();
  const tab = search.get('tab') === 'past' ? 'past' : 'upcoming';
  const plans = useQuery(`plans:${lang}:${tab}`, () => getPlans(tab));

  useMeta({ title: t('myEventsTitle'), noindex: true }); // R4, R13

  return (
    <div className="content">
      <header className="page-head">
        <h1 className="t-headline">{t('myEventsTitle')}</h1>
        <p className="t-body-l">{t('myEventsSubtitle')}</p>
      </header>
      <nav className="filters" role="tablist">
        <Link role="tab" aria-selected={tab === 'upcoming'} className={`filter-chip${tab === 'upcoming' ? ' is-active' : ''}`} to={path('/my-events')} replace>
          {t('tabUpcoming')}
        </Link>
        <Link role="tab" aria-selected={tab === 'past'} className={`filter-chip${tab === 'past' ? ' is-active' : ''}`} to={`${path('/my-events')}?tab=past`} replace>
          {t('tabPast')}
        </Link>
      </nav>

      {plans.status === 'loading' && <SkeletonCards />}
      {plans.status === 'error' && <ErrorState error={plans.error} onRetry={plans.reload} />}
      {plans.status === 'success' && plans.data.items.length === 0 && (
        <StateView illustration="empty" title={tab === 'past' ? t('myEventsEmptyPast') : t('myEventsEmptyUpcoming')}>
          <Link className="btn btn--primary btn--block" to={path(`/${config.defaultCity}`)}>
            {t('toEvents')}
          </Link>
        </StateView>
      )}
      {plans.status === 'success' && plans.data.items.length > 0 && (
        <div className="cards">
          {plans.data.items.map((item) => (
            <PlanTicket key={item.event.event_id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

/** The same ticket as in the feed, with the action row under it (Figma «Мои встречи»). */
function PlanTicket({ item }: { item: PlanItem }) {
  const { t, path, cardDate, time, stub } = useI18n();
  const handoff = useHandoff();
  const unread = item.chat?.unread_count ?? 0;
  const parts = stub(item.event.start_at);
  const appPath = `event/${item.event.event_id}`;
  const cancelled = item.event.state === 'cancelled';

  return (
    <div className="ticket">
      <article className={`event-card${cancelled ? ' is-cancelled' : ''}`}>
        <Link to={path(`/e/${item.event.event_id}`)} className="event-card__link">
          <div className="event-card__main">
            <div className="event-card__media">
              {item.cover ? <img src={item.cover.url} alt={item.cover.alt_text ?? ''} loading="lazy" /> : <CoverArt seed={item.event.event_id} />}
            </div>
            <div className="event-card__body" style={{ paddingRight: 0 }}>
              <p className="event-card__when">
                {cardDate(item.event.start_at)} · {time(item.event.start_at)}
              </p>
              <h3 className="event-card__title">{item.event.title}</h3>
              {item.place_name && (
                <p className="meta">
                  <Icon name="map_pin" size={16} />
                  <span>{item.place_name}</span>
                </p>
              )}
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
            <PlanStatus item={item} />
          </div>
        </Link>
      </article>
      <div className="ticket__actions">
        {item.chat && (
          // Chat hands off to the app (A13); the unread count is the same as in the app.
          <button type="button" className="btn btn--text btn--small" onClick={() => handoff({ reason: 'chat', appPath: `${appPath}/chat` })}>
            <Icon name="chats_outline" size={18} />
            {unread > 0 ? `${t('chat')} · ${unread}` : t('chat')}
          </button>
        )}
        {item.next_action !== 'none' && (
          <button type="button" className="btn btn--primary btn--small push" onClick={() => handoff({ reason: 'generic', appPath })}>
            {item.next_action === 'confirm_attendance' ? t('imComing') : t('openInApp')}
          </button>
        )}
      </div>
    </div>
  );
}
/** Same statuses as in the app (BRQ-08 S1). */
function PlanStatus({ item }: { item: PlanItem }) {
  const { t } = useI18n();
  if (item.event.state === 'cancelled') {
    return <Chip tone="error">{item.cancellation_reason ? t('statusCancelledReason', { reason: item.cancellation_reason }) : t('statusCancelled')}</Chip>;
  }
  if (item.role === 'organizer') return <Chip tone="info">{t('statusOrganizing')}</Chip>;
  switch (item.participation_status) {
    case 'going':
      return <Chip tone="success">{t('statusGoing')}</Chip>;
    case 'pending':
      return <Chip tone="info">{t('requestPending')}</Chip>;
    case 'waitlisted':
      return <Chip tone="warning">{item.waitlist_position ? t('waitlistOrd', { position: item.waitlist_position }) : t('statusWaitlisted')}</Chip>;
    case 'attended':
      return <Chip tone="success">{t('statusAttended')}</Chip>;
    case 'missed':
      return <Chip tone="error">{t('statusMissed')}</Chip>;
    case 'unrecorded':
      return <Chip>{t('statusUnrecorded')}</Chip>;
    default:
      return item.event.state === 'completed' ? <Chip>{t('statusEnded')}</Chip> : null;
  }
}
