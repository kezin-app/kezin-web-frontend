// Private link (BRQ-12 S3, A9–A11). URL: /{lang}/i/{token}
// A guest sees only title, date, time, organizer name and the "Private" label (R3, AC8).
// A signed-in user redeems the link and goes to the event page (member view, A10).
import { useEffect } from 'react';
import { ApiError } from '../api/client';
import { previewPrivateLink, redeemPrivateLink } from '../api/endpoints';
import type { PrivatePreview, PrivateRedeem } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Icon } from '../components/Icon';
import { Chip, ErrorState, StateView } from '../components/ui';
import { Callout } from './EventPage';
import { useI18n } from '../i18n';
import { config } from '../lib/config';
import { useMeta, useQuery } from '../lib/hooks';
import { markPrivatePage, setHttpStatus } from '../lib/ssr';
import { SkeletonPage } from '../components/Feedback';
import { Link, navigate, useLocation } from '../lib/router';

export function PrivateLinkPage({ token }: { token: string }) {
  const { t, path, longDate, time, lang } = useI18n();
  const { signedIn } = useAuth();
  const { pathname } = useLocation();

  const result = useQuery<PrivatePreview | PrivateRedeem>(`private:${lang}:${token}:${signedIn ? 'u' : 'g'}`, () =>
    signedIn ? redeemPrivateLink(token) : previewPrivateLink(token),
  );

  markPrivatePage(); // never cached in a shared cache
  useMeta({ title: t('privateTitle'), noindex: true }); // R4

  const data = result.data;
  useEffect(() => {
    if (data && data.state === 'accepted') navigate(path(`/e/${data.event.event_id}`), { replace: true });
  }, [data, path]);

  if (result.status === 'loading' || data?.state === 'accepted') return <SkeletonPage />;

  if (result.status === 'error') {
    const status = result.error instanceof ApiError ? result.error.status : -1;
    if (status === 410 || status === 404) {
      setHttpStatus(410); // AC9, AC14: HTTP 410 and no event data
      // A9: revoked, regenerated, expired, used up or started — no event data.
      return (
        <StateView illustration="invite_invalid" title={t('privateInvalidTitle')} text={t('inviteInvalidText')}>
          <Link className="btn btn--primary btn--block" to={path(`/${config.defaultCity}`)}>
            {t('toEvents')}
          </Link>
        </StateView>
      );
    }
    return <ErrorState error={result.error} onRetry={result.reload} />;
  }

  if (!data) return null;

  if (data.state === 'cancelled') {
    // A11: title only.
    return (
      <div className="content content--narrow">
        <h1 className="t-headline">{data.title}</h1>
        <Callout icon="close" tone="error" title={t('eventCancelled')} text={t('privateCancelledText')} />
      </div>
    );
  }

  // Figma «Приватная ссылка · гость»: title, «Приватная», date, author, hint, two buttons.
  return (
    <div className="content content--narrow">
      <h1 className="t-headline">{data.title}</h1>
      <div className="chips">
        <Chip tone="info">
          <Icon name="info" size={18} />
          {t('privateLabel2')}
        </Chip>
      </div>
      <p className="event__date">
        {longDate(data.start_at)} · {time(data.start_at)}
      </p>
      <p className="t-body-l">{t('privateAuthor', { name: data.organizer_display_name })}</p>
      <p className="t-body-m muted">{t('privateHidden2')}</p>
      <div className="btn-row">
        <Link className="btn btn--primary" to={`${path('/sign-in')}?next=${encodeURIComponent(pathname)}`}>
          {t('signInAndJoin')}
        </Link>
        <a className="btn btn--outline" href={`${config.deepLinkBase}invite/${encodeURIComponent(token)}`}>
          {t('openInApp')}
        </a>
      </div>
    </div>
  );
}
