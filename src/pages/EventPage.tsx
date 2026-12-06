import { useEffect, useRef, useState, type ReactNode } from 'react';
import { isApiError } from '../api/client';
import { api } from '../api/endpoints';
import type { EventDetail, JoinAvailability } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ErrorState, NotFoundState } from '../components/ErrorState';
import { storeLinks, useHandoff } from '../components/Handoff';
import { Icon } from '../components/Icon';
import { Avatar, Button, Dialog, Divider, Loading, StatusLabel, useToast } from '../components/ui';
import { useI18n } from '../i18n';
import { useCatalog } from '../lib/catalog';
import { useDocumentMeta } from '../lib/meta';
import { paths } from '../lib/paths';
import { savePendingJoin, takePendingJoin } from '../lib/pending';
import { Link, useRouter } from '../lib/router';
import { useAsync } from '../lib/useAsync';
import { AckDialog } from './AckDialog';

type JoinKind = 'join' | 'request' | 'join_waitlist';

/** Public Event page (BRQ-12 S1, A1–A6, A10) and the member view after joining. */
export function EventPage({ eventId }: { eventId: string }) {
  const { t, lang } = useI18n();
  const { signedIn, session } = useAuth();
  const state = useAsync(() => api.event(eventId), [eventId, lang, session?.userId]);

  if (state.loading && !state.data) return <Loading label={t.common.loading} />;
  if (state.error) {
    if (isApiError(state.error) && (state.error.status === 404 || state.error.status === 422)) {
      return <NotFoundState kind="event" />;
    }
    return <ErrorState error={state.error} onRetry={state.reload} />;
  }
  const event = state.data!;
  // Hidden, removed or not yet published events are not shown on the web (A3).
  if (['hidden', 'draft', 'under_review'].includes(event.state) && event.audience !== 'organizer') {
    return <NotFoundState kind="event" />;
  }
  return <EventView key={`${event.event_id}-${signedIn}`} event={event} reload={state.reload} />;
}

function EventView({ event, reload }: { event: EventDetail; reload: () => void }) {
  const { t, lang, fmt } = useI18n();
  const { signedIn } = useAuth();
  const catalog = useCatalog();
  const toast = useToast();
  const openHandoff = useHandoff();

  const isPrivate = event.type === 'private';
  const cityName = event.location?.city.name;
  const when = `${fmt.eventWhen(event.start_at, event.end_at)}${cityName ? ` · ${cityName}` : ''}`;
  const description = event.description ?? '';

  useDocumentMeta({
    title: t.event.pageTitle(event.title),
    description: description.slice(0, 160),
    noindex: isPrivate || event.state !== 'published' || event.audience !== 'guest',
    alternatePath: isPrivate ? undefined : `/e/${event.event_id}`,
    lang,
  });

  const share = async () => {
    const url = `${window.location.origin}/${lang}/e/${event.event_id}`;
    try {
      if (navigator.share) await navigator.share({ title: event.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast(t.event.shareCopied);
      }
    } catch {
      /* the user closed the share sheet */
    }
  };

  const cover = event.photos?.[0] ?? event.location?.place?.cover ?? null;
  const categorySlug = catalog.categories.find((c) => c.id === event.category?.id)?.slug;
  const citySlug = catalog.cities.find((c) => c.id === event.location?.city.id)?.slug ?? catalog.defaultCity?.slug ?? 'almaty';

  return (
    <div className="event-columns">
      <section className="stack-16" aria-labelledby="event-title">
        <h1 id="event-title" className="t-headline-large" style={{ wordBreak: 'break-word' }}>
          {event.title}
        </h1>
        <div className="row-8">
          <StatusLabel tone="info" icon={isPrivate ? 'lock' : 'info'}>
            {isPrivate ? t.common.private : t.common.public}
          </StatusLabel>
          {event.category &&
            (categorySlug && !isPrivate ? (
              <Link className="status status--neutral" to={paths.category(lang, citySlug, categorySlug)}>
                {event.category.name}
              </Link>
            ) : (
              <StatusLabel>{event.category.name}</StatusLabel>
            ))}
          <StatusLabel>{event.restriction?.label || '18+'}</StatusLabel>
          {event.state === 'cancelled' && <StatusLabel tone="error">{t.card.cancelled}</StatusLabel>}
          {event.state === 'completed' && <StatusLabel>{t.card.ended}</StatusLabel>}
        </div>
        <p className="t-title-medium">{when}</p>

        {cover && (
          <div className="event-hero">
            <img src={cover.url} alt={cover.alt_text ?? ''} />
          </div>
        )}
        {event.photos && event.photos.length > 1 && (
          <div className="photo-strip" aria-label={t.event.photos}>
            {event.photos.slice(1).map((p) => (
              <a key={p.media_id} href={p.url} target="_blank" rel="noopener noreferrer">
                <img src={p.url} alt={p.alt_text ?? ''} loading="lazy" />
              </a>
            ))}
          </div>
        )}

        {description ? (
          <p className="t-body-large pre-wrap">{description}</p>
        ) : (
          isPrivate && !event.location && <p className="t-body-medium muted">{t.event.memberAddressHidden}</p>
        )}

        <EventFacts event={event} />

        {event.location && (
          <section className="stack-12" aria-labelledby="where-head">
            <div className="stack-8">
              <h2 id="where-head" className="t-title-large">
                {t.event.meetingPlace}
              </h2>
              {event.meeting_point && (
                <p className="t-body-small muted">
                  {t.event.meetingPoint}: {event.meeting_point.address.text}
                  {event.meeting_point.note ? ` — ${event.meeting_point.note}` : ''}
                </p>
              )}
            </div>
            <MapPreview lat={event.location.address.point.lat} lng={event.location.address.point.lng} />
            <div className="stack-8">
              {event.location.place && <p className="t-body-medium">{event.location.place.name}</p>}
              <p className="t-body-medium">
                {[event.location.district?.name, event.location.address.text].filter(Boolean).join(' · ')}
              </p>
              <a
                className="t-body-small muted"
                style={{ textDecoration: 'underline' }}
                href={`https://www.openstreetmap.org/?mlat=${event.location.address.point.lat}&mlon=${event.location.address.point.lng}#map=16/${event.location.address.point.lat}/${event.location.address.point.lng}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t.event.openMap} · {t.event.mapCaption}
              </a>
            </div>
          </section>
        )}
      </section>

      <aside className="event-side" aria-label={t.event.join}>
        <JoinPanel event={event} reload={reload} citySlug={citySlug} categorySlug={categorySlug} />
        <OrganizerRow event={event} />
        <Divider />
        <div className="row-8">
          <Button variant="text" icon="share" onClick={share}>
            {t.event.share}
          </Button>
          {signedIn && event.audience === 'member' && (
            <Button variant="text" icon="message" onClick={() => openHandoff({ kind: 'chat', eventId: event.event_id })}>
              {t.event.chat}
            </Button>
          )}
        </div>
        <p className="t-title-small">{t.event.betterInApp}</p>
        <div className="row-8">
          <a className="btn btn--outlined btn--small" href={storeLinks.appStore} target="_blank" rel="noopener noreferrer">
            App Store
          </a>
          <a className="btn btn--outlined btn--small" href={storeLinks.googlePlay} target="_blank" rel="noopener noreferrer">
            Google Play
          </a>
          <Button variant="text" small onClick={() => openHandoff({ kind: 'event', eventId: event.event_id })}>
            {t.event.openInApp}
          </Button>
        </div>
      </aside>
    </div>
  );
}

function EventFacts({ event }: { event: EventDetail }) {
  const { t, fmt } = useI18n();
  const rows: [string, string][] = [];
  if (event.languages?.length) {
    rows.push([t.event.languages, event.languages.map((l) => t.event.eventLanguages[l] ?? l).join(', ')]);
  }
  if (event.attributes?.skill_level) rows.push([t.event.skill, t.event.skillLevels[event.attributes.skill_level]]);
  if (event.attributes?.equipment) rows.push([t.event.equipment, event.attributes.equipment]);
  if (event.attributes?.cost_outside) {
    const c = event.attributes.cost_outside;
    rows.push([t.event.costOutside, t.event.costValue(fmt.money(c.amount_kzt), c.covers)]);
  }
  if (event.restriction) {
    const r = event.restriction;
    rows.push([t.event.restriction, [r.label, r.justification_text].filter(Boolean).join(' — ')]);
  }
  if (!rows.length) return null;
  return (
    <dl className="facts t-body-medium">
      {rows.map(([k, v]) => (
        <div key={k} style={{ display: 'contents' }}>
          <dt>{k}</dt>
          <dd className="pre-wrap">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** OpenStreetMap embed (maps: OpenStreetMap, founder decision). */
function MapPreview({ lat, lng }: { lat: number; lng: number }) {
  const { t } = useI18n();
  const d = 0.006;
  const bbox = [lng - d, lat - d / 2, lng + d, lat + d / 2].join(',');
  return (
    <div className="map-preview">
      <iframe
        title={t.event.meetingPlace}
        loading="lazy"
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`}
      />
    </div>
  );
}

function OrganizerRow({ event }: { event: EventDetail }) {
  const { t, lang } = useI18n();
  const { signedIn } = useAuth();
  const { navigate } = useRouter();
  const openHandoff = useHandoff();
  const org = event.organizer;
  const deleted = org.person.is_deleted;
  const name = deleted ? t.common.deletedUser : org.person.display_name;

  const stats = [t.event.organizerStats(org.events_created, org.events_attended)];
  if (org.attendance_rate_percent !== null) stats.push(t.event.attendanceRate(org.attendance_rate_percent));
  if (org.cancellations_90d !== null) stats.push(t.event.cancellations(org.cancellations_90d));

  const content = (
    <>
      <Avatar name={name} media={deleted ? null : org.person.avatar} />
      <span className="stack-8" style={{ gap: 4, minWidth: 0 }}>
        <span className="t-title-small organizer-row__name">
          {name} · {t.event.organizerSuffix}
        </span>
        {!deleted && <span className="t-body-small muted">{stats.join(' · ')}</span>}
        {!deleted && org.is_commercial && <span className="t-body-small muted">{t.event.commercial}</span>}
      </span>
    </>
  );

  if (deleted) return <div className="organizer-row" style={{ cursor: 'default' }}>{content}</div>;
  // Guests see no profile link: a tap opens the registration wall (BRQ-01 S11, BRQ-12 AC13).
  // Signed-in users: other people's profiles are app-only on the web (BRQ-12 §3).
  return (
    <button
      type="button"
      className="organizer-row"
      onClick={() =>
        signedIn ? openHandoff({ kind: 'other', path: `u/${org.person.user_id}` }) : navigate(`/${lang}/u/${org.person.user_id}`)
      }
    >
      {content}
    </button>
  );
}

function JoinPanel({
  event,
  reload,
  citySlug,
  categorySlug,
}: {
  event: EventDetail;
  reload: () => void;
  citySlug: string;
  categorySlug?: string;
}) {
  const { t, lang, fmt } = useI18n();
  const { signedIn, me, reloadMe, refreshBadges } = useAuth();
  const { navigate } = useRouter();
  const toast = useToast();
  const openHandoff = useHandoff();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<JoinKind | null>(null);
  const [ack, setAck] = useState<JoinKind | null>(null);
  const resumed = useRef(false);

  const capacity = event.capacity ?? 0;
  const joined = event.joined_count ?? 0;
  const left = event.seats_left ?? Math.max(0, capacity - joined);
  const full = event.is_full ?? left <= 0;
  const viewer = event.viewer;

  // What the main button does now.
  let availability: JoinAvailability | 'guest' | 'organizer' | 'closed';
  if (event.state === 'cancelled' || event.state === 'completed') availability = 'closed';
  else if (event.audience === 'organizer') availability = 'organizer';
  else if (!signedIn) availability = 'guest';
  else availability = viewer?.join_availability ?? (full ? 'join_waitlist' : event.join_policy === 'approval' ? 'request' : 'join');

  const guestKind: JoinKind = full ? 'join_waitlist' : event.join_policy === 'approval' ? 'request' : 'join';

  // After sign-in the visitor returns here and confirms the pending join with one tap (S1 step 4).
  useEffect(() => {
    if (resumed.current || !signedIn) return;
    resumed.current = true;
    if (takePendingJoin(event.event_id) && (availability === 'join' || availability === 'request' || availability === 'join_waitlist')) {
      setConfirm(availability);
    }
  }, [signedIn, availability, event.event_id]);

  const doJoin = async (kind: JoinKind) => {
    setBusy(true);
    try {
      if (kind === 'join_waitlist') await api.joinWaitlist(event.event_id);
      else await api.join(event.event_id);
      toast(kind === 'join_waitlist' ? t.event.waitlistToast : kind === 'request' ? t.event.requestToast : t.event.joinedToast);
      refreshBadges();
      reload();
    } catch (error) {
      if (isApiError(error) && error.details?.offer === 'join_waitlist') {
        toast(error.message || t.card.full);
        reload();
      } else if (isApiError(error) && error.status === 401) {
        savePendingJoin(event.event_id);
        navigate(paths.signIn(lang, paths.event(lang, event.event_id)));
      } else {
        toast(isApiError(error) && error.message ? error.message : t.errors.generic);
      }
    } finally {
      setBusy(false);
    }
  };

  // The risk acknowledgment is accepted once before the first join (BRQ-05 / spec 104-1).
  const start = async (kind: JoinKind) => {
    setConfirm(null);
    const current = me ?? (await reloadMe());
    if (current && !current.risk_acknowledgments.participant.is_current) {
      setAck(kind);
      return;
    }
    await doJoin(kind);
  };

  const onMain = (kind: JoinKind) => {
    if (!signedIn) {
      savePendingJoin(event.event_id);
      navigate(paths.signIn(lang, paths.event(lang, event.event_id)));
      return;
    }
    start(kind);
  };

  const seatsLine =
    capacity > 0 ? (full ? t.event.seatsFull(joined, capacity) : t.event.seatsLine(joined, capacity, left)) : null;

  let body: ReactNode = null;
  if (availability === 'closed') {
    body =
      event.state === 'cancelled' ? (
        <div className="notice notice--error">
          <Icon name="x" />
          <div className="stack-8">
            <p className="t-title-small">{t.event.cancelledTitle}</p>
            {event.cancellation?.reason_label && (
              <p className="t-body-medium">{t.event.cancelledReason(event.cancellation.reason_label)}</p>
            )}
          </div>
        </div>
      ) : (
        <div className="notice">
          <Icon name="clock" />
          <div className="stack-8">
            <p className="t-title-small">{t.event.ended}</p>
            <p className="t-body-medium muted">{t.event.endedText}</p>
            <Link
              className="btn btn--outlined btn--small"
              to={categorySlug ? paths.category(lang, citySlug, categorySlug) : paths.feed(lang, citySlug)}
            >
              {t.event.upcomingInCategory}
            </Link>
          </div>
        </div>
      );
  } else if (availability === 'organizer') {
    body = (
      <Button block onClick={() => openHandoff({ kind: 'event', eventId: event.event_id })}>
        {t.event.openInApp}
      </Button>
    );
  } else if (availability === 'member') {
    const status = viewer?.participation_status;
    const label =
      status === 'pending'
        ? t.event.requestSent
        : viewer?.waitlist_position
          ? t.event.onWaitlist(viewer.waitlist_position)
          : t.event.youAreGoing;
    body = (
      <div className="notice notice--brand">
        <Icon name="check" />
        <p className="t-title-small">{label}</p>
      </div>
    );
  } else if (availability === 'restriction_not_met' || availability === 'unavailable') {
    body = (
      <>
        <Button block disabled>
          {t.event.join}
        </Button>
        <p className="t-body-small muted">
          {availability === 'restriction_not_met' ? t.event.restrictionNotMet : t.event.unavailable}
        </p>
      </>
    );
  } else {
    const kind: JoinKind = availability === 'guest' ? guestKind : availability;
    const label = kind === 'join_waitlist' ? t.event.joinWaitlist : kind === 'request' ? t.event.request : t.event.join;
    body = (
      <>
        <Button block loading={busy} onClick={() => onMain(kind)}>
          {label}
        </Button>
        {kind === 'request' && <p className="t-body-small muted">{t.event.approvalHint}</p>}
      </>
    );
  }

  const confirmTitle =
    confirm === 'join_waitlist' ? t.event.confirmWaitlistTitle : confirm === 'request' ? t.event.confirmRequestTitle : t.event.confirmTitle;

  return (
    <div className="stack-16">
      {seatsLine && (
        <div className="stack-8">
          <p className="t-title-medium">{seatsLine}</p>
          <p className="t-body-small muted">{t.event.namesHidden}</p>
        </div>
      )}
      {body}

      <Dialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirmTitle}
        actions={
          <>
            <Button variant="outlined" onClick={() => setConfirm(null)}>
              {t.common.cancel}
            </Button>
            <Button loading={busy} onClick={() => confirm && start(confirm)} data-autofocus>
              {t.common.confirm}
            </Button>
          </>
        }
      >
        <p className="t-body-medium muted">{t.event.confirmText(event.title, fmt.shortWhen(event.start_at))}</p>
      </Dialog>

      <AckDialog
        open={!!ack}
        documents={me?.risk_acknowledgments.participant.required_documents ?? []}
        onClose={() => setAck(null)}
        onAccepted={async () => {
          const kind = ack;
          setAck(null);
          await reloadMe();
          if (kind) await doJoin(kind);
        }}
      />
    </div>
  );
}

