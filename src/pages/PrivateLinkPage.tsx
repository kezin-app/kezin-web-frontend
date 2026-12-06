import { useEffect } from 'react';
import { isApiError } from '../api/client';
import { api } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { ErrorState } from '../components/ErrorState';
import { useHandoff } from '../components/Handoff';
import { Icon } from '../components/Icon';
import { Button, ButtonLink, Loading, InviteInvalidIllustration, StateView, StatusLabel } from '../components/ui';
import { useI18n } from '../i18n';
import { useCatalog } from '../lib/catalog';
import { useDocumentMeta } from '../lib/meta';
import { paths } from '../lib/paths';
import { useRouter } from '../lib/router';
import { useAsync } from '../lib/useAsync';

/**
 * Private link (BRQ-12 S3, A9, A10, A11). A guest sees only title, date and time, the
 * Organizer's name and the "Private" label; a signed-in user redeems the link and opens the event.
 * The page is never indexed (R4).
 */
export function PrivateLinkPage({ token }: { token: string }) {
  const { t, lang } = useI18n();
  const { signedIn } = useAuth();
  useDocumentMeta({ title: t.privateLink.pageTitle, noindex: true, lang });
  return signedIn ? <Redeem token={token} /> : <Preview token={token} />;
}

function Redeem({ token }: { token: string }) {
  const { t, lang } = useI18n();
  const { navigate } = useRouter();
  const state = useAsync(() => api.redeemPrivateLink(token), [token]);

  useEffect(() => {
    if (state.data?.state === 'accepted') {
      navigate(paths.event(lang, state.data.event.event_id), { replace: true });
    }
  }, [state.data, lang, navigate]);

  if (state.loading || state.data?.state === 'accepted') return <Loading label={t.privateLink.opening} />;
  if (state.error) return <LinkError error={state.error} onRetry={state.reload} />;
  return <CancelledView title={state.data!.title} />;
}

function Preview({ token }: { token: string }) {
  const { t, lang, fmt } = useI18n();
  const openHandoff = useHandoff();
  const state = useAsync(() => api.previewPrivateLink(token), [token, lang]);

  if (state.loading) return <Loading label={t.common.loading} />;
  if (state.error) return <LinkError error={state.error} onRetry={state.reload} />;
  const preview = state.data!;
  if (preview.state === 'cancelled') return <CancelledView title={preview.title} />;

  return (
    <section className="stack-24 page__content--narrow" style={{ alignSelf: 'center', width: '100%' }}>
      <h1 className="t-headline-large">{preview.title}</h1>
      <div className="row-8">
        <StatusLabel tone="info" icon="lock">
          {t.privateLink.privateLabel}
        </StatusLabel>
      </div>
      <p className="t-title-medium">
        {fmt.dateOnly(preview.start_date)} · {fmt.time(preview.start_at)}
      </p>
      <p className="t-body-large">{t.privateLink.organizer(preview.organizer_display_name)}</p>
      <p className="t-body-small muted">{t.privateLink.hiddenInfo}</p>
      <div className="row-8">
        <ButtonLink to={paths.signIn(lang, paths.privateLink(lang, token))}>{t.privateLink.signInToJoin}</ButtonLink>
        <Button variant="outlined" onClick={() => openHandoff({ kind: 'other', path: `i/${token}` })}>
          {t.event.openInApp}
        </Button>
      </div>
    </section>
  );
}

function CancelledView({ title }: { title: string }) {
  const { t, lang } = useI18n();
  const { defaultCity } = useCatalog();
  return (
    <StateView
      illustration={
        <span className="dialog__icon">
          <Icon name="x" size={28} />
        </span>
      }
      title={t.privateLink.cancelledTitle}
      text={`«${title}»`}
    >
      <ButtonLink block to={paths.feed(lang, defaultCity?.slug ?? 'almaty')}>
        {t.common.toEvents}
      </ButtonLink>
    </StateView>
  );
}

function LinkError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t, lang } = useI18n();
  const { defaultCity } = useCatalog();
  // A9: revoked, regenerated, expired, use limit reached or the event has started (410).
  // A malformed or truncated token (422 VALIDATION_FAILED) is the same dead invitation for the visitor.
  if (isApiError(error) && (error.status === 410 || error.status === 404 || error.status === 422)) {
    return (
      <StateView illustration={<InviteInvalidIllustration />} title={t.privateLink.invalidTitle} text={t.privateLink.invalidText}>
        <ButtonLink block to={paths.feed(lang, defaultCity?.slug ?? 'almaty')}>
          {t.common.toEvents}
        </ButtonLink>
      </StateView>
    );
  }
  return <ErrorState error={error} onRetry={onRetry} />;
}
