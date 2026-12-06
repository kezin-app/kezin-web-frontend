import { useState } from 'react';
import { api } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { ErrorState } from '../components/ErrorState';
import { useHandoff } from '../components/Handoff';
import { Icon } from '../components/Icon';
import { Avatar, Button, Dialog, Loading } from '../components/ui';
import { useI18n } from '../i18n';
import { useDocumentMeta } from '../lib/meta';
import { useAsync } from '../lib/useAsync';

/** Own profile as others see it, read-only (BRQ-12 S6 step 3; BRQ-02 S1). Editing hands off to the app. */
export function ProfilePage() {
  const { t, lang } = useI18n();
  const { signOut } = useAuth();
  const openHandoff = useHandoff();
  const state = useAsync(() => api.ownProfile(), [lang]);
  const [confirmOut, setConfirmOut] = useState(false);
  const [busy, setBusy] = useState(false);

  useDocumentMeta({ title: t.profile.pageTitle, noindex: true, lang });

  if (state.loading && !state.data) return <Loading label={t.common.loading} />;
  if (state.error) return <ErrorState error={state.error} onRetry={state.reload} />;
  const p = state.data!;

  const meta = [
    p.city?.name,
    t.profile.monthsOnKezin(p.months_on_platform),
    p.spoken_languages.map((l) => t.profile.spokenLanguages[l] ?? l).join(', '),
  ]
    .filter(Boolean)
    .join(' · ');

  const reliability = p.reliability;
  const filled = reliability.percent !== null ? Math.round(reliability.percent / 10) : 0;

  return (
    <>
      <div className="page__intro">
        <h1 className="t-headline-large">{t.profile.title}</h1>
        <p className="t-body-medium muted">{t.profile.intro}</p>
      </div>

      <div className="profile">
        <div className="profile__cover">
          {p.cover?.url ? <img src={p.cover.url} alt={p.cover.alt_text ?? ''} /> : <CoverPattern />}
          <button
            type="button"
            className="icon-btn"
            style={{ position: 'absolute', top: 12, right: 12 }}
            aria-label={t.profile.settings}
            onClick={() => openHandoff({ kind: 'settings' })}
          >
            <Icon name="settings" />
          </button>
        </div>
        <div className="profile__head">
          <Avatar name={p.display_name} media={p.avatar} size={80} />
          <Button variant="outlined" small onClick={() => openHandoff({ kind: 'profile-edit' })}>
            {t.profile.editInApp}
          </Button>
        </div>
        <div className="stack-8" style={{ padding: '0 16px' }}>
          <h2 className="t-headline-small">{p.display_name}</h2>
          <p className="t-body-small muted">{meta}</p>
          {p.commercial.is_commercial && <p className="t-body-small">{t.profile.commercial}</p>}
        </div>

        {p.interests.length > 0 && (
          <section className="stack-8" style={{ padding: '0 16px' }} aria-labelledby="interests-head">
            <h3 id="interests-head" className="t-title-small">
              {t.profile.interests}
            </h3>
            <div className="chip-row">
              {p.interests.map((i) => (
                <span key={i.id} className="status status--neutral">
                  {i.name}
                </span>
              ))}
            </div>
          </section>
        )}

        <div className="card">
          <div className="stats">
            <Stat value={p.stats.events_created} label={t.profile.created} />
            <Stat value={p.stats.events_attended} label={t.profile.attended} />
            {p.stats.reputation?.attendance_rate_percent != null && (
              <Stat value={`${p.stats.reputation.attendance_rate_percent} %`} label={t.profile.attendanceRate} />
            )}
            {p.stats.reputation && <Stat value={p.stats.reputation.cancellations_90d} label={t.profile.cancellations} />}
          </div>
        </div>

        <div className="card">
          <div className="row-12" style={{ justifyContent: 'space-between' }}>
            <h3 className="t-title-small">{t.profile.reliability}</h3>
            {reliability.percent !== null && <span className="t-title-large">{reliability.percent} %</span>}
          </div>
          {reliability.percent !== null ? (
            <div className="segments" aria-hidden="true">
              {Array.from({ length: 10 }, (_, i) => (
                <span key={i} className={i < filled ? 'is-on' : undefined} />
              ))}
            </div>
          ) : null}
          <p className="t-body-small muted">
            {reliability.percent !== null
              ? `${t.profile.reliabilityHint} ${t.profile.reliabilityCounted(reliability.confirmations_counted)}`
              : t.profile.reliabilityNone}
          </p>
          {reliability.restriction && (
            <p className="t-body-small" style={{ color: 'var(--kz-error)' }}>
              {t.profile.restriction}: {reliability.restriction.reason}
            </p>
          )}
        </div>

        <div className="row-8">
          <Button variant="outlined" icon="logOut" onClick={() => setConfirmOut(true)}>
            {t.profile.signOut}
          </Button>
        </div>
      </div>

      <Dialog
        open={confirmOut}
        onClose={() => setConfirmOut(false)}
        title={`${t.profile.signOut}?`}
        icon="logOut"
        actions={
          <>
            <Button
              variant="outlined"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                await signOut('all_devices');
              }}
            >
              {t.profile.signOutAll}
            </Button>
            <Button
              loading={busy}
              onClick={async () => {
                setBusy(true);
                await signOut('this_device');
              }}
              data-autofocus
            >
              {t.profile.signOut}
            </Button>
          </>
        }
      />
    </>
  );
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="stack-8" style={{ gap: 0 }}>
      <span className="stat__value">{value}</span>
      <span className="t-body-small muted">{label}</span>
    </div>
  );
}

/** Default cover from Figma: grey lines with one brand line. */
function CoverPattern() {
  return (
    <svg viewBox="0 0 640 200" preserveAspectRatio="none" aria-hidden="true">
      <rect width="640" height="200" fill="#f2f2f2" />
      <polyline points="0,120 80,90 160,110 240,60 320,100 400,70 480,95 560,60 640,90" fill="none" stroke="#c8c8c8" strokeWidth="2" />
      <polyline points="0,150 80,125 160,140 240,100 320,130 400,105 480,125 560,100 640,120" fill="none" stroke="#c8c8c8" strokeWidth="2" />
      <polyline points="0,185 80,170 160,175 240,135 320,165 400,120 480,150 560,135 640,155" fill="none" stroke="#5726d2" strokeWidth="3" />
      <circle cx="400" cy="120" r="5" fill="#5726d2" />
    </svg>
  );
}
