// Own profile as others see it (BRQ-12 S6.3), plus the profile link route for other people.
// URLs: /{lang}/me · /{lang}/u/{userId}
import { getOwnProfile } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { useHandoff } from '../components/Handoff';
import { Icon } from '../components/Icon';
import { RegistrationWall } from '../components/RegistrationWall';
import { Avatar, Chip, ErrorState, StateView } from '../components/ui';
import { SkeletonPage } from '../components/Feedback';
import { markPrivatePage } from '../lib/ssr';
import { useI18n } from '../i18n';
import { useMeta, useQuery } from '../lib/hooks';
import { Redirect, navigate } from '../lib/router';

export function ProfilePage() {
  const { signedIn, ready } = useAuth();
  const { t } = useI18n();
  markPrivatePage();
  useMeta({ title: t('profileTitle'), noindex: true }); // R4, R13
  if (!ready) return <SkeletonPage />;
  if (!signedIn) return <RegistrationWall section="profile" />; // A14
  return <OwnProfile />;
}

/** Profile links: guests see the registration wall with no profile data (A12, R11);
 *  signed-in users open other people's profiles in the app (out of web scope). */
export function UserProfileLinkPage({ userId }: { userId: string }) {
  const { signedIn, me, ready } = useAuth();
  const { t, path } = useI18n();
  const handoff = useHandoff();
  markPrivatePage();
  useMeta({ title: t('navProfile'), noindex: true });
  if (!ready) return <SkeletonPage />;
  if (!signedIn) return <RegistrationWall section="otherProfile" />;
  if (me?.user_id === userId) return <Redirect to={path('/me')} />;
  return (
    <StateView illustration="info" title={t('otherProfileTitle')} text={t('otherProfileText')}>
      <button type="button" className="btn btn--primary" onClick={() => handoff({ reason: 'generic', appPath: `user/${userId}` })}>
        {t('handoffOpen')}
      </button>
    </StateView>
  );
}

function OwnProfile() {
  const { t, tp, path, lang } = useI18n();
  const { signOut } = useAuth();
  const handoff = useHandoff();
  const profile = useQuery(`profile:${lang}`, () => getOwnProfile());

  useMeta({ title: t('profileTitle'), noindex: true });

  if (profile.status === 'loading') return <SkeletonPage />;
  if (profile.status === 'error') return <ErrorState error={profile.error} onRetry={profile.reload} />;

  const p = profile.data;
  const rate = p.stats.reputation.attendance_rate_percent;
  const langNames: Record<string, string> = { ru: t('eventLangRu'), kk: t('eventLangKk'), en: t('eventLangEn'), other: t('eventLangOther') };

  const attended = p.stats.events_attended;
  const total = rate ? Math.max(attended, Math.round((attended * 100) / rate)) : 0;
  const filled = rate === null ? 0 : Math.round(rate / 10);
  const nativeNames: Record<string, string> = { ru: 'Русский', kk: 'Қазақша', en: 'English' };
  const meta = [
    p.city?.name,
    p.months_on_platform === 0 ? t('profileMonthsNone') : tp('monthsIn', p.months_on_platform),
    p.spoken_languages.length > 0 ? p.spoken_languages.map((l) => nativeNames[l] ?? langNames[l] ?? l).join(', ') : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const edit = () => handoff({ reason: 'profile', appPath: 'profile/edit' });

  // Figma «Мой профиль»: cover, avatar with camera badge, «Редактировать», name, meta, reliability card.
  return (
    <div className="content">
      <header className="page-head">
        <h1 className="t-headline">{t('profileTitle2')}</h1>
        <p className="t-body-l">{t('profileSubtitle')}</p>
      </header>
      <article className="profile">
        <div className="profile__cover">
          {p.cover ? (
            <img src={p.cover.url} alt={p.cover.alt_text ?? ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <svg className="cover-lines" viewBox="0 0 526 152" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 110 L90 60 L160 95 L250 40 L340 90 L420 55 L526 100" fill="none" stroke="var(--outline)" strokeWidth="1.5" />
              <path d="M0 140 L110 100 L200 125 L300 80 L400 118 L526 90" fill="none" stroke="var(--brand)" strokeWidth="2" />
            </svg>
          )}
          <div className="profile__cover-actions">
            {!p.cover && (
              <button type="button" className="btn btn--small" onClick={edit}>
                <Icon name="camera" size={18} />
                {t('addCover')}
              </button>
            )}
            <button type="button" className="icon-btn icon-btn--small" aria-label={t('settingsLabel')} onClick={() => handoff({ reason: 'profile', appPath: 'settings' })}>
              <Icon name="settings" size={22} />
            </button>
          </div>
        </div>
        <div className="profile__head">
          <span className="profile__avatar">
            <Avatar name={p.display_name} media={p.avatar} size={80} />
            <button type="button" className="profile__camera" aria-label={t('changePhoto')} onClick={edit}>
              <Icon name="camera" size={14} />
            </button>
          </span>
          <button type="button" className="btn btn--outline btn--small" onClick={edit}>
            {t('editAction')}
          </button>
        </div>
        <div className="profile__name">
          <h2 className="t-headline" style={{ fontSize: 28, lineHeight: '36px' }}>
            {p.display_name}
          </h2>
          <p className="t-body-m muted">{meta}</p>
        </div>
        {p.interests.length > 0 && (
          <div className="chips" style={{ padding: '0 12px' }} aria-label={t('profileInterests')}>
            {p.interests.map((i) => (
              <Chip key={i.id}>{i.name}</Chip>
            ))}
          </div>
        )}
        <div style={{ padding: '0 12px' }}>
          <button type="button" className="btn btn--outline btn--small" onClick={edit}>
            {t('profileEditInApp')}
          </button>
        </div>

        <section className="reliability" aria-labelledby="rel-title">
          <div className="reliability__head">
            <h3 id="rel-title" className="t-title-m">
              {t('reliabilityTitle')}
            </h3>
            <span className="t-title-m">{rate === null ? '—' : `${rate} %`}</span>
          </div>
          <div className="reliability__bar" aria-hidden="true">
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} className={i < filled ? 'is-on' : ''} />
            ))}
          </div>
          <p className="t-body-s muted">{rate === null ? t('reliabilityNone') : t('reliabilityText', { attended, total })}</p>
          <div>
            <a className="btn btn--text btn--small" href={path('/legal?type=community_rules')}>
              {t('howCounted')}
            </a>
          </div>
        </section>

        <button
          type="button"
          className="btn btn--text"
          style={{ alignSelf: 'flex-start' }}
          onClick={async () => {
            await signOut();
            navigate(path('/'), { replace: true });
          }}
        >
          {t('signOut')}
        </button>
      </article>
    </div>
  );
}
