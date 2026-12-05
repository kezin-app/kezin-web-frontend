// Event page (BRQ-12 S1, A1–A6, A10). URL: /{lang}/e/{eventId}
// Rendered on the server for guests (FR-120); hidden / removed / private events → HTTP 404 (A3, AC4).
import { useEffect, useState, type ReactNode } from 'react';
import { ApiError } from '../api/client';
import { getEvent, joinEvent, joinWaitlist } from '../api/endpoints';
import type { EventFull, EventRestricted } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { RiskAckDialog } from '../components/AccountDialogs';
import { OrganizerBlock } from '../components/EventParts';
import { SkeletonPage, useSnackbar } from '../components/Feedback';
import { useHandoff } from '../components/Handoff';
import { Icon, type IconName } from '../components/Icon';
import { Dialog } from '../components/Dialog';
import { MapView, routeUrl, type MapPoint } from '../components/MapView';
import { Chip, ErrorState, StateView, StoreButtons } from '../components/ui';
import { useI18n } from '../i18n';
import { track } from '../lib/analytics';
import { loadCatalogs } from '../lib/catalogs';
import { config } from '../lib/config';
import { useMeta, useQuery } from '../lib/hooks';
import { Link, navigate, useLocation } from '../lib/router';
import { markPrivatePage, setHttpStatus } from '../lib/ssr';

export function EventPage({ eventId }: { eventId: string }) {
  const { t, lang, path } = useI18n();
  const { signedIn } = useAuth();
  const event = useQuery(`event:${lang}:${eventId}:${signedIn ? 'u' : 'g'}`, () => getEvent(eventId));

  const notFound = event.status === 'error' && event.error instanceof ApiError && event.error.status === 404;
  const data = event.data;
  const isPrivate = data?.type === 'private';
  if (notFound) setHttpStatus(404);
  if (isPrivate) markPrivatePage();

  useMeta({
    title: notFound ? t('eventNotFoundTitle') : (data?.title ?? t('loading')),
    description: data && 'description' in data ? data.description.slice(0, 160) : undefined,
    // Private events are never indexed (R4); public pages carry hreflang (R7).
    noindex: notFound || isPrivate || signedIn,
    alternatePath: `/e/${eventId}`,
  });

  useEffect(() => {
    if (data) track('event_view', { category_id: 'category' in data ? data.category.id : null, event_type: data.type });
  }, [data]);

  if (event.status === 'loading') return <SkeletonPage />;
  if (notFound) {
    // A3: hidden / removed / private through the public route → "Event not found", no event data.
    return (
      <StateView illustration="not_found" title={t('eventNotFoundTitle')} text={t('notFoundEventText')}>
        <Link className="btn btn--primary btn--block" to={path(`/${config.defaultCity}`)}>
          {t('toEvents')}
        </Link>
      </StateView>
    );
  }
  if (event.status === 'error' || !data) return <ErrorState error={event.error} onRetry={event.reload} />;
  if (data.audience === 'restricted') return <RestrictedEvent event={data} />;
  return <FullEvent event={data} onChanged={event.reload} />;
}

/** Private event seen by a signed-in non-member: only title, date, time, organizer, «Приватная» (R3). */
function RestrictedEvent({ event }: { event: EventRestricted }) {
  const { t, longDate, time } = useI18n();
  return (
    <div className="content content--narrow">
      <h1 className="t-headline">{event.title}</h1>
      <div className="chips">
        <Chip tone="info">
          <Icon name="info" size={18} />
          {t('privateLabel2')}
        </Chip>
      </div>
      <p className="event__date">
        {longDate(event.start_at)} · {time(event.start_at)}
      </p>
      <p className="t-body-l">{t('privateAuthor', { name: event.organizer.person.display_name })}</p>
      <p className="t-body-m muted">{t('privateHidden2')}</p>
    </div>
  );
}

/** Shared/Callout (Filled, Brand tint): ended, cancelled, member of a private event. */
export function Callout({ icon = 'info', tone, title, text, action }: { icon?: IconName; tone?: 'error'; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className={`callout${tone ? ` callout--${tone}` : ''}`} role="status">
      <Icon name={icon} size={24} />
      <div className="callout__body">
        <p className="callout__title">{title}</p>
        {text && <p className="callout__text">{text}</p>}
        {action && <div className="callout__action">{action}</div>}
      </div>
    </div>
  );
}

/** Figma «Страница встречи · десктоп»: two columns — about the event | seats, «Записаться», organizer, apps. */
function FullEvent({ event, onChanged }: { event: EventFull; onChanged: () => void }) {
  const { t, tp, path, lang, longDate, date, time, number } = useI18n();
  const { signedIn } = useAuth();
  const handoff = useHandoff();
  const ended = event.state === 'completed';
  const cancelled = event.state === 'cancelled';
  const open = !ended && !cancelled;

  // Slug of the category for the "upcoming in this category" link (A1).
  const catalogs = useQuery(`catalogs:${lang}:${config.defaultCity}`, () => loadCatalogs(lang, config.defaultCity));
  const categorySlug = catalogs.data?.categories.find((c) => c.id === event.category.id)?.slug;

  const sameDay = date(event.start_at) === date(event.end_at);
  const langNames: Record<string, string> = { ru: t('eventLangRu'), kk: t('eventLangKk'), en: t('eventLangEn'), other: t('eventLangOther') };
  const skillNames = { any: t('skillAny'), beginner: t('skillBeginner'), intermediate: t('skillIntermediate'), advanced: t('skillAdvanced') };
  const attrs = event.attributes;
  const r = event.restriction;
  const age = r && (r.age_min || r.age_max) ? (r.age_max ? `${r.age_min ?? 18}–${r.age_max}` : `${r.age_min}+`) : '18+';

  const points: MapPoint[] = [{ kind: 'event', lat: event.location.address.point.lat, lng: event.location.address.point.lng, label: event.location.address.text }];
  if (event.meeting_point) {
    points.push({ kind: 'meet', lat: event.meeting_point.address.point.lat, lng: event.meeting_point.address.point.lng, label: event.meeting_point.address.text });
  }
  const destination = points[points.length - 1];

  const report = () => {
    track('report', { event_type: event.type });
    if (signedIn) handoff({ reason: 'generic', appPath: `event/${event.event_id}/report` });
    else navigate(`${path('/complaint')}?event=${event.event_id}`);
  };

  const facts = [
    event.languages.length > 0 ? t('eventLanguages', { languages: event.languages.map((l) => langNames[l] ?? l).join(', ') }) : null,
    attrs?.skill_level ? t('eventSkill', { level: skillNames[attrs.skill_level] }) : null,
    attrs?.equipment ? t('eventEquipment', { equipment: attrs.equipment }) : null,
    attrs?.cost_outside ? t('eventCost', { amount: number(attrs.cost_outside.amount_kzt), covers: attrs.cost_outside.covers }) : null,
    event.join_policy === 'approval' ? t('eventApproval') : null,
  ].filter(Boolean) as string[];

  return (
    <div className="event">
      <div className="event__main">
        <h1 className="t-headline">{event.title}</h1>
        <div className="chips">
          <Chip tone="info">
            <Icon name="info" size={18} />
            {event.type === 'private' ? t('privateLabel2') : t('publicLabel')}
          </Chip>
          <Chip>{event.category.name}</Chip>
          {r?.gender === 'female' && (
            <Chip tone="info">
              <Icon name="venus" size={18} />
              {r.label}
            </Chip>
          )}
          <Chip>{age}</Chip>
        </div>

        {event.type === 'private' && event.audience === 'member' && <Callout icon="check" title={t('memberTitle')} text={t('memberText')} />}
        {ended && (
          <Callout
            title={t('endedTitle')}
            text={t('endedText')}
            action={
              <Link className="btn btn--text btn--brand-text btn--small" to={path(`/${config.defaultCity}${categorySlug ? `/${categorySlug}` : ''}`)}>
                {t('endedAction')}
              </Link>
            }
          />
        )}
        {cancelled && (
          <Callout
            icon="close"
            tone="error"
            title={t('eventCancelled')}
            text={event.cancellation ? t('cancelledText', { reason: event.cancellation.reason_label.toLowerCase() }) : undefined}
          />
        )}

        <p className="event__date">
          {longDate(event.start_at)} · {time(event.start_at)}–{sameDay ? time(event.end_at) : `${date(event.end_at)}, ${time(event.end_at)}`} · {event.location.city.name}
        </p>
        {/* User content is shown as written (R8). */}
        <p className="event__desc t-body-l">{event.description}</p>
        {r && <p className="t-body-m muted">{t('restrictionWhy2', { reason: r.justification_text })}</p>}
        {facts.length > 0 && (
          <ul className="event__lines">
            {facts.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        )}

        {!cancelled && (
          <>
            <div className="event__place-head">
              <h2 className="t-title-l">{t('meetingPlace')}</h2>
              {event.meeting_point?.note && <p className="t-body-s muted">{event.meeting_point.note}</p>}
            </div>
            <MapView points={points} />
            <div className="event__lines">
              {event.meeting_point && (
                <p className="meta">
                  <span className="legend-dot legend-dot--meet" aria-hidden="true" />
                  <span className="t-body-m" style={{ color: 'var(--on-surface)' }}>
                    {t('eventMeetingPoint', { address: event.meeting_point.address.text })}
                  </span>
                </p>
              )}
              <p className="meta">
                <span className="legend-dot legend-dot--event" aria-hidden="true" />
                <span className="t-body-m" style={{ color: 'var(--on-surface)' }}>
                  {t('eventLocation', { address: event.location.address.text })}
                  {event.location.district ? ` · ${event.location.district.name}` : ''}
                </span>
              </p>
              <a className="link t-body-s" href={routeUrl(destination)} target="_blank" rel="noopener noreferrer">
                {t('routeLink')}
              </a>
            </div>
          </>
        )}
      </div>

      <aside className="event__side">
        <p className="event__seats">
          {t('countOf', { joined: event.joined_count, capacity: event.capacity })}
          {open && ` · ${event.is_full ? t('noSeats') : tp('seatsLeftLower', event.seats_left)}`}
        </p>
        <p className="event__hint">{t('namesHidden')}</p>
        {open && <JoinBlock event={event} onChanged={onChanged} />}
        <OrganizerBlock organizer={event.organizer} />
        {open && (
          <div className="event__app">
            <p className="t-title-s">{t('moreInApp')}</p>
            <StoreButtons />
          </div>
        )}
        {/* Complaint about the event (BRQ-11 A1): guests on the site, signed-in users in the app. */}
        <button type="button" className="btn btn--text btn--small report-link" style={{ alignSelf: 'flex-start' }} onClick={report}>
          <Icon name="warning" size={18} />
          {t('reportLink')}
        </button>
      </aside>
    </div>
  );
}

/** "Join" for guests (handoff / web sign-in) and signed-in users (S1 steps 2–4, A4, A6, FR-013). */
function JoinBlock({ event, onChanged }: { event: EventFull; onChanged: () => void }) {
  const { t, path, cardDate, time } = useI18n();
  const { signedIn, me, refreshBadges, refreshMe } = useAuth();
  const handoff = useHandoff();
  const snackbar = useSnackbar();
  const { pathname, search } = useLocation();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [askAck, setAskAck] = useState(false);
  const [askLogin, setAskLogin] = useState(false);
  const [ackDone, setAckDone] = useState(false);
  const viewer = event.viewer;
  const appPath = `event/${event.event_id}`;

  // After web sign-in the visitor comes back with ?join=1 and confirms with one tap (S1 step 4, never silently).
  useEffect(() => {
    if (signedIn && search.get('join') === '1') {
      navigate(pathname, { replace: true });
      if (viewer && ['join', 'request', 'join_waitlist'].includes(viewer.join_availability)) setConfirming(true);
    }
  }, [signedIn, search, pathname, viewer]);

  const doJoin = async () => {
    if (!viewer) return;
    // Risk acknowledgment before the first join (BRQ-01 S6).
    const ack = me?.risk_acknowledgments?.participant;
    if (ack && !ack.is_current && !ackDone) {
      setAskAck(true);
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      if (viewer.join_availability === 'join_waitlist') {
        await joinWaitlist(event.event_id);
        snackbar(t('snackWaitlisted'));
      } else {
        const r = await joinEvent(event.event_id);
        snackbar(r.relation === 'pending' ? t('snackRequested') : t('snackJoined'));
      }
      track('join', { category_id: event.category.id, event_type: event.type });
      refreshBadges();
      onChanged();
    } catch (e) {
      const code = e instanceof ApiError ? e.errorCode : '';
      setMessage(
        code === 'EVENT_FULL'
          ? t('joinErrorFull')
          : code.includes('GATE') || code.includes('CONSENT') || code.includes('ACK')
            ? t('joinErrorGate')
            : e instanceof ApiError && e.status === 0
              ? t('errorOffline')
              : t('errorText'),
      );
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  if (!signedIn || !viewer) {
    const label = event.is_full ? t('joinWaitlist') : t('joinAction');
    const showChoice = () =>
      handoff({
        reason: 'join',
        appPath,
        extra: {
          label: t('handoffSignInWeb'),
          onClick: () => navigate(`${path('/sign-in')}?next=${encodeURIComponent(`${pathname}?join=1`)}`),
        },
      });
    // AC3: on a phone with the app installed the app opens on the same event;
    // if nothing happens (no app), the "install or sign in on the web" choice is shown.
    const onJoin = () => {
      // Desktop (Figma «Войдите, чтобы записаться»): sign in on the site, then confirm.
      if (!/Android|iPhone|iPad/i.test(navigator.userAgent)) return setAskLogin(true);
      const timer = setTimeout(() => {
        if (document.visibilityState === 'visible') showChoice();
      }, 1200);
      document.addEventListener('visibilitychange', () => clearTimeout(timer), { once: true });
      window.location.href = `${config.deepLinkBase}${appPath}`;
    };
    const signInHref = `${path('/sign-in')}?next=${encodeURIComponent(`${pathname}?join=1`)}`;
    return (
      <>
        <button type="button" className="btn btn--primary btn--block" onClick={onJoin}>
          {label}
        </button>
        {askLogin && (
          <Dialog title={t('loginJoinTitle')} icon="person" onClose={() => setAskLogin(false)}>
            <p className="dialog__text">{t('loginJoinText')}</p>
            <div className="dialog__actions">
              <button type="button" className="btn btn--outline" onClick={() => setAskLogin(false)}>
                {t('notNow')}
              </button>
              <Link className="btn btn--primary" to={signInHref}>
                {t('navSignIn')}
              </Link>
            </div>
          </Dialog>
        )}
      </>
    );
  }

  const status = viewer.participation_status;
  let content;
  switch (viewer.join_availability) {
    case 'member':
      content = (
        <>
          <div className="chips">
            <Chip tone={status === 'pending' ? 'info' : 'success'}>
              <Icon name="check" size={18} /> {status === 'pending' ? t('requestPending') : t('joinGoing')}
            </Chip>
          </div>
          <button type="button" className="btn btn--outline btn--block" onClick={() => handoff({ reason: 'chat', appPath: `${appPath}/chat` })}>
            <Icon name="chats_outline" size={20} /> {t('chat')}
          </button>
        </>
      );
      break;
    case 'restriction_not_met':
      content = <p className="notice">{t('joinRestricted', { restriction: event.restriction?.label ?? '' })}</p>;
      break;
    case 'unavailable':
      content = (
        <p className="event__seats">
          {viewer.waitlist_position
            ? t('waitlistOrd', { position: viewer.waitlist_position })
            : status === 'pending'
              ? t('joinRequested')
              : t('joinUnavailable')}
        </p>
      );
      break;
    default: {
      const label = viewer.join_availability === 'join_waitlist' ? t('joinWaitlist') : viewer.join_availability === 'request' ? t('joinRequest') : t('joinAction');
      content = (
        <button type="button" className="btn btn--primary btn--block" disabled={busy} aria-busy={busy} onClick={doJoin}>
          {busy ? <span className="spinner spinner--small" aria-hidden="true" /> : label}
        </button>
      );
    }
  }

  return (
    <>
      {content}
      {message && (
        <p className="notice notice--error" role="alert">
          {message}
        </p>
      )}
      {confirming && (
        <Dialog title={t('confirmTitle')} icon="info" onClose={() => setConfirming(false)}>
          <p className="dialog__text">{t('confirmText', { title: event.title, date: cardDate(event.start_at), time: time(event.start_at) })}</p>
          <div className="dialog__actions">
            <button type="button" className="btn btn--outline" onClick={() => setConfirming(false)}>
              {t('cancelAction')}
            </button>
            <button type="button" className="btn btn--primary" disabled={busy} onClick={doJoin}>
              {t('confirmAction')}
            </button>
          </div>
        </Dialog>
      )}
      {askAck && me?.risk_acknowledgments && (
        <RiskAckDialog
          documents={me.risk_acknowledgments.participant.required_documents}
          onClose={() => setAskAck(false)}
          onAccepted={() => {
            setAskAck(false);
            setAckDone(true);
            refreshMe();
            // Continue the pending join right after the acknowledgment.
            setConfirming(true);
          }}
        />
      )}
    </>
  );
}
