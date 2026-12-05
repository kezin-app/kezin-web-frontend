// Registration wall (BRQ-01 S11, BRQ-12 A12, A14), same as the app's KezinRegistrationWall:
// illustration, title, description, benefit rows, «Register» (Primary) and «Sign in» (Text),
// and a link to the documents (BRQ-14 S2 step 4). Carries noindex and no profile data.
import { useI18n } from '../i18n';
import { useMeta } from '../lib/hooks';
import { Link, useLocation } from '../lib/router';
import { Icon, type IconName } from './Icon';

type Section = 'myEvents' | 'notifications' | 'profile' | 'otherProfile';

export function RegistrationWall({ section }: { section: Section }) {
  const { t, path } = useI18n();
  const { href } = useLocation();

  const copy = {
    myEvents: { title: t('wallMyEventsTitle'), text: t('wallMyEventsText'), benefits: [t('wallBenefitsMyEvents1'), t('wallBenefitsMyEvents2'), t('wallBenefitsMyEvents3')] },
    notifications: { title: t('wallNotificationsTitle'), text: t('wallNotificationsText'), benefits: [t('wallBenefitsNotif1'), t('wallBenefitsNotif2'), t('wallBenefitsNotif3')] },
    profile: { title: t('wallProfileTitle'), text: t('wallProfileText'), benefits: [t('wallBenefitsProfile1'), t('wallBenefitsProfile2'), t('wallBenefitsProfile3')] },
    otherProfile: { title: t('wallOtherProfileTitle'), text: t('wallOtherProfileText'), benefits: [t('wallBenefitsOther1'), t('wallBenefitsOther2'), t('wallBenefitsOther3')] },
  }[section];

  // Figma: person · plus · chat icons on the benefit rows.
  const icons: IconName[] = ['person', 'add', 'chats_outline'];
  useMeta({ title: copy.title, noindex: true });
  const signIn = `${path('/sign-in')}?next=${encodeURIComponent(href)}`;

  return (
    <section className="wall">
      <img className="wall__illustration" src="/illustrations/celebrate.svg" alt="" width={240} height={180} />
      <div className="wall__head">
        <h1 className="wall__title">{copy.title}</h1>
        <p className="wall__text">{copy.text}</p>
      </div>
      <ul className="wall__benefits">
        {copy.benefits.map((b, i) => (
          <li key={b}>
            <Icon name={icons[i] ?? 'check'} size={24} />
            {b}
          </li>
        ))}
      </ul>
      <div className="wall__actions">
        <Link className="btn btn--primary btn--block" to={`${signIn}&register=1`}>
          {t('wallRegister')}
        </Link>
        <p className="t-body-m">
          {t('wallHaveAccount')}{' '}
          <Link className="link" to={signIn}>
            {t('navSignIn')}
          </Link>
        </p>
      </div>
      <Link className="link small" to={path('/legal')}>
        {t('docsAndRules')}
      </Link>
    </section>
  );
}
