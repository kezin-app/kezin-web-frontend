import { api } from '../api/endpoints';
import type { PlanItem } from '../api/types';
import { EventCard } from '../components/EventCard';
import { ErrorState } from '../components/ErrorState';
import { useHandoff } from '../components/Handoff';
import { Icon } from '../components/Icon';
import { Button, ButtonLink, Loading, EmptyIllustration, StateView } from '../components/ui';
import { useI18n } from '../i18n';
import { useCatalog } from '../lib/catalog';
import { useDocumentMeta } from '../lib/meta';
import { paths } from '../lib/paths';
import { Link, useSearchParams } from '../lib/router';
import { useAsync } from '../lib/useAsync';
import { stubStatusForPlan } from './eventStatus';

/** My events, read-only (BRQ-12 S6 step 1, AC16). Chat and actions hand off to the app (A13). */
export function MyEventsPage() {
  const { t, lang } = useI18n();
  const search = useSearchParams();
  const section = search.get('section') === 'past' ? 'past' : 'upcoming';
  const { defaultCity } = useCatalog();
  const state = useAsync(() => api.plans(section), [section, lang]);

  useDocumentMeta({ title: t.myEvents.pageTitle, noindex: true, lang });

  const items = state.data?.items ?? [];

  return (
    <>
      <div className="page__intro">
        <h1 className="t-headline-large">{t.myEvents.title}</h1>
        <p className="t-body-medium muted">{t.myEvents.intro}</p>
        <nav className="chip-row" aria-label={t.myEvents.title}>
          <Link className="chip" to={paths.myEvents(lang)} aria-current={section === 'upcoming' ? 'page' : undefined}>
            {t.myEvents.upcoming}
          </Link>
          <Link className="chip" to={`${paths.myEvents(lang)}?section=past`} aria-current={section === 'past' ? 'page' : undefined}>
            {t.myEvents.past}
          </Link>
        </nav>
      </div>
      {state.loading && !state.data ? (
        <Loading label={t.common.loading} />
      ) : state.error ? (
        <ErrorState error={state.error} onRetry={state.reload} />
      ) : items.length === 0 ? (
        <StateView
          illustration={<EmptyIllustration />}
          title={section === 'upcoming' ? t.myEvents.emptyUpcoming : t.myEvents.emptyPast}
          text={section === 'upcoming' ? t.myEvents.emptyUpcomingText : undefined}
        >
          <ButtonLink block to={paths.feed(lang, defaultCity?.slug ?? 'almaty')}>
            {t.common.toFeed}
          </ButtonLink>
        </StateView>
      ) : (
        <div className="event-grid">
          {items.map((item) => (
            <PlanCard key={`${item.event.event_id}-${item.role}`} item={item} />
          ))}
        </div>
      )}
    </>
  );
}

function PlanCard({ item }: { item: PlanItem }) {
  const { t, lang } = useI18n();
  const openHandoff = useHandoff();
  const eventId = item.event.event_id;

  const actionLabel: Record<PlanItem['next_action'], string | null> = {
    none: null,
    confirm_attendance: t.card.confirmAttendance,
    show_qr: t.card.showQr,
    scan_qr: t.card.scanQr,
    check_off: t.card.checkOff,
  };
  const action = actionLabel[item.next_action];

  return (
    <EventCard
      data={{
        eventId,
        href: paths.event(lang, eventId),
        title: item.event.title,
        startAt: item.event.start_at,
        cover: item.cover,
        locationLabel: item.place_name,
        muted: item.event.state === 'cancelled',
      }}
      stubStatus={stubStatusForPlan(item, t)}
      footer={
        item.chat || action || item.cancellation_reason ? (
          <>
            {item.cancellation_reason && <span className="t-body-small muted">{item.cancellation_reason}</span>}
            {item.chat && (
              <Button
                variant="text"
                small
                onClick={() => openHandoff({ kind: 'chat', chatId: item.chat!.chat_id, eventId })}
                aria-label={t.card.chat(item.chat.unread_count)}
              >
                <Icon name="message" size={20} />
                {t.card.chat(item.chat.unread_count)}
              </Button>
            )}
            {action && (
              <Button small onClick={() => openHandoff({ kind: 'event', eventId })}>
                {action}
              </Button>
            )}
          </>
        ) : null
      }
    />
  );
}
