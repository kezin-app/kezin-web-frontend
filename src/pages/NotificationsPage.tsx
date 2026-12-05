// Notification center, last 30 days, newest first, grouped Today / Earlier, unread highlighted
// (BRQ-12 S6.2, BRQ-10 S3). URL: /{lang}/notifications
import { useState } from 'react';
import { getNotifications, markAllRead, markRead } from '../api/endpoints';
import type { NotificationItem } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { SkeletonList, useSnackbar } from '../components/Feedback';
import { useHandoff } from '../components/Handoff';
import { Icon, type IconName } from '../components/Icon';
import { RegistrationWall } from '../components/RegistrationWall';
import { ErrorState, StateView } from '../components/ui';
import { useI18n } from '../i18n';
import { config } from '../lib/config';
import { useMeta, useQuery } from '../lib/hooks';
import { navigate } from '../lib/router';
import { markPrivatePage } from '../lib/ssr';

export function NotificationsPage() {
  const { signedIn, ready } = useAuth();
  const { t } = useI18n();
  markPrivatePage();
  useMeta({ title: t('notificationsTitle'), noindex: true }); // R4, R13
  if (!ready) return <SkeletonList />;
  if (!signedIn) return <RegistrationWall section="notifications" />; // A14
  return <Notifications />;
}

const dayKey = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: config.timeZone }).format(new Date(iso));

function Notifications() {
  const { t, path, lang, dateTime, ago } = useI18n();
  const { setNotificationsBadge } = useAuth();
  const handoff = useHandoff();
  const snackbar = useSnackbar();
  const list = useQuery(`notifications:${lang}`, () => getNotifications());
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [allRead, setAllRead] = useState(false);

  useMeta({ title: t('notificationsTitle'), noindex: true });

  const isRead = (n: NotificationItem) => allRead || n.is_read || readIds.has(n.notification_id);

  const open = async (n: NotificationItem) => {
    if (!isRead(n)) {
      setReadIds((s) => new Set(s).add(n.notification_id));
      markRead(n.notification_id).then((r) => setNotificationsBadge(r.unread_count)).catch(() => undefined);
    }
    // Opens the target on the web if it exists here, otherwise hands off to the app.
    const { target } = n;
    if (target.type === 'event' && target.event_id) navigate(path(`/e/${target.event_id}`));
    else if (target.type === 'chat' && target.event_id) handoff({ reason: 'chat', appPath: `event/${target.event_id}/chat` });
    else if (target.type !== 'none') handoff({ reason: 'generic', appPath: `notifications/${n.notification_id}` });
  };

  const readAll = async () => {
    setAllRead(true);
    try {
      const r = await markAllRead();
      setNotificationsBadge(r.unread_count);
      snackbar(t('snackAllRead'));
    } catch {
      setAllRead(false);
    }
  };

  const items = [...(list.data?.items ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const hasUnread = items.some((n) => !isRead(n));
  const today = dayKey(new Date().toISOString());
  const groups = [
    { key: 'today', title: t('notifToday'), items: items.filter((n) => dayKey(n.created_at) === today) },
    { key: 'earlier', title: t('notifEarlier'), items: items.filter((n) => dayKey(n.created_at) !== today) },
  ].filter((g) => g.items.length > 0);

  // Icon by kind, as in Figma: place → map pin, people → person, time → clock, chat → chat bubble.
  const iconFor = (n: NotificationItem): IconName =>
    n.target.type === 'chat'
      ? 'chats_outline'
      : /request|decision|join|member|participant/i.test(n.type)
        ? 'person'
        : /remind|start|time|attendance/i.test(n.type)
          ? 'clock'
          : n.target.type === 'event'
            ? 'map_pin'
            : 'bell';

  return (
    <div className="content content--reading">
      <header className="page-head">
        <h1 className="t-headline">{t('notificationsTitle')}</h1>
        <p className="t-body-l">{t('notifSubtitle')}</p>
      </header>

      {list.status === 'loading' && <SkeletonList />}
      {list.status === 'error' && <ErrorState error={list.error} onRetry={list.reload} />}
      {list.status === 'success' && items.length === 0 && <StateView illustration="empty" title={t('notificationsEmptyTitle')} text={t('notificationsEmptyText')} />}
      {groups.map((g, i) => (
        <section key={g.key} className="notif-group">
          <div className="notif-group__head">
            <h2 className="t-title-s">{g.title}</h2>
            {i === 0 && hasUnread && (
              <button type="button" className="btn btn--text btn--small" onClick={readAll}>
                {t('readAll')}
              </button>
            )}
          </div>
          <ul className="notif-group">
            {g.items.map((n) => (
              <li key={n.notification_id}>
                <button type="button" className={`notification${isRead(n) ? '' : ' is-unread'}`} onClick={() => open(n)}>
                  <Icon name={iconFor(n)} size={24} />
                  <span className="notification__body">
                    <span className="notification__type">{n.title}</span>
                    {n.event_title && <span className="notification__event">{n.event_title}</span>}
                    <span className="notification__text">{n.message}</span>
                    <span className="notification__time">{g.key === 'today' ? ago(n.created_at) : dateTime(n.created_at)}</span>
                  </span>
                  {!isRead(n) && <span className="unread-dot" role="img" aria-label={t('unread')} />}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
