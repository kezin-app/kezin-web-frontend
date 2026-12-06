import { useState } from 'react';
import { api } from '../api/endpoints';
import type { NotificationItem } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ErrorState } from '../components/ErrorState';
import { useHandoff } from '../components/Handoff';
import { Icon, type IconName } from '../components/Icon';
import { Button, Loading, EmptyIllustration, StateView, useToast } from '../components/ui';
import { useI18n } from '../i18n';
import { useDocumentMeta } from '../lib/meta';
import { paths } from '../lib/paths';
import { useRouter } from '../lib/router';
import { useAsync } from '../lib/useAsync';

const ICONS: Partial<Record<string, IconName>> = {
  join_request_received: 'users',
  join_request_decided: 'check',
  waitlist_promoted: 'check',
  event_changed: 'mapPin',
  event_cancelled: 'x',
  reminder_24h: 'clock',
  reminder_2h: 'clock',
  event_review_status: 'info',
  chat_message: 'message',
  case_update: 'info',
  decision_applied: 'warning',
  event_invitation: 'person',
  account_security: 'lock',
  data_export: 'info',
  check_off_reminder: 'clock',
  marketing_recommendation: 'calendar',
  marketing_news: 'bell',
  incident_notice: 'warning',
};

/** Notification center of the last 30 days, read-only with "Mark all as read" (BRQ-12 S6 step 2). */
export function NotificationsPage() {
  const { t, lang, fmt } = useI18n();
  const { setUnreadNotifications } = useAuth();
  const toast = useToast();
  const state = useAsync(() => api.notifications(), [lang]);
  const [marking, setMarking] = useState(false);

  useDocumentMeta({ title: t.notifications.pageTitle, noindex: true, lang });

  const items = state.data?.items ?? [];
  const hasUnread = items.some((i) => !i.is_read);
  const todayKey = fmt.dayKey(new Date());
  const today = items.filter((i) => fmt.dayKey(i.created_at) === todayKey);
  const earlier = items.filter((i) => fmt.dayKey(i.created_at) !== todayKey);

  const markAll = async () => {
    setMarking(true);
    try {
      const r = await api.markAllRead();
      setUnreadNotifications(r.unread_count);
      state.setData((prev) => ({ ...prev!, items: prev!.items.map((i) => ({ ...i, is_read: true })) }));
      toast(t.notifications.allRead);
    } catch {
      toast(t.errors.generic);
    } finally {
      setMarking(false);
    }
  };

  const markOne = (id: string) => {
    state.setData((prev) => ({ ...prev!, items: prev!.items.map((i) => (i.notification_id === id ? { ...i, is_read: true } : i)) }));
  };

  return (
    <>
      <div className="page__intro">
        <h1 className="t-headline-large">{t.notifications.title}</h1>
        <p className="t-body-medium muted">{t.notifications.intro}</p>
      </div>
      {state.loading && !state.data ? (
        <Loading label={t.common.loading} />
      ) : state.error ? (
        <ErrorState error={state.error} onRetry={state.reload} />
      ) : items.length === 0 ? (
        <StateView illustration={<EmptyIllustration />} title={t.notifications.empty} text={t.notifications.emptyText} />
      ) : (
        <div className="stack-16">
          {[
            { key: 'today', title: t.common.today, list: today },
            { key: 'earlier', title: t.common.earlier, list: earlier },
          ]
            .filter((g) => g.list.length > 0)
            .map((group, index) => (
              <section key={group.key} className="stack-8" aria-labelledby={`n-${group.key}`}>
                <div className="section-head">
                  <h2 id={`n-${group.key}`} className="t-title-large">
                    {group.title}
                  </h2>
                  {index === 0 && hasUnread && (
                    <Button variant="text" small loading={marking} onClick={markAll}>
                      {t.notifications.markAll}
                    </Button>
                  )}
                </div>
                <ul className="notif-list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                  {group.list.map((item) => (
                    <li key={item.notification_id}>
                      <NotificationRow item={item} onRead={markOne} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
        </div>
      )}
    </>
  );
}

function NotificationRow({ item, onRead }: { item: NotificationItem; onRead: (id: string) => void }) {
  const { t, lang, fmt } = useI18n();
  const { setUnreadNotifications } = useAuth();
  const { navigate } = useRouter();
  const openHandoff = useHandoff();

  const ago = () => {
    const minutes = Math.floor((Date.now() - new Date(item.created_at).getTime()) / 60000);
    if (minutes < 1) return t.common.justNow;
    if (minutes < 60) return t.common.minutesAgo(minutes);
    if (minutes < 24 * 60) return t.common.hoursAgo(Math.floor(minutes / 60));
    return fmt.shortWhen(item.created_at);
  };

  const open = () => {
    if (!item.is_read) {
      onRead(item.notification_id);
      api.markRead(item.notification_id).then((r) => setUnreadNotifications(r.unread_count), () => {});
    }
    const target = item.target;
    // A tap opens the target on the web if it exists there, otherwise hands off to the app (S6 step 2).
    if (target.type === 'event' && target.event_id) navigate(paths.event(lang, target.event_id));
    else if (target.type === 'chat') openHandoff({ kind: 'chat', chatId: target.chat_id ?? undefined, eventId: target.event_id ?? undefined });
    else if (target.type === 'settings' || target.type === 'notification_settings') openHandoff({ kind: 'settings' });
    else if (target.type === 'none') return;
    else if (target.event_id) openHandoff({ kind: 'event', eventId: target.event_id });
    else openHandoff({ kind: 'other' });
  };

  return (
    <button type="button" className={`notif${item.is_read ? '' : ' notif--unread'}`} onClick={open}>
      <span className="notif__icon">
        <Icon name={ICONS[item.type] ?? 'bell'} size={20} />
      </span>
      <span className="notif__body">
        <span className="t-title-small">{item.title || t.notifTypes.fallback}</span>
        {item.event_title && <span className="t-title-small" style={{ fontWeight: 400 }}>{item.event_title}</span>}
        {item.message && <span className="t-body-small muted">{item.message}</span>}
        <span className="t-body-small muted">{ago()}</span>
      </span>
      {!item.is_read && <span className="notif__dot" aria-label="●" />}
    </button>
  );
}
