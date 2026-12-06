import { Icon, type IconName } from '../components/Icon';
import { ButtonLink, MountainIllustration } from '../components/ui';
import { useI18n } from '../i18n';
import { useDocumentMeta } from '../lib/meta';
import { paths } from '../lib/paths';
import { Link, useRouter } from '../lib/router';

export type WallKind = 'profile' | 'myEvents' | 'notifications';

/**
 * Registration wall ("Register first", BRQ-01 S11; BRQ-12 A12, A14, AC13, AC18).
 * Layout of Figma «Product/Shared/RegistrationWall». No profile data is requested or rendered;
 * the page carries noindex, nofollow. After web sign-in the visitor returns to the same URL.
 */
export function RegistrationWall({ kind }: { kind: WallKind }) {
  const { t, lang } = useI18n();
  const { location } = useRouter();
  const next = location.pathname + location.search;
  const title =
    kind === 'profile' ? t.wall.titleProfile : kind === 'myEvents' ? t.wall.titleMyEvents : t.wall.titleNotifications;

  useDocumentMeta({ title: `${title} — Kezin`, noindex: true, lang });

  const benefits: [IconName, string][] = [
    ['person', t.wall.featureProfiles],
    ['plus', t.wall.featureJoin],
    ['message', t.wall.featureChats],
  ];

  return (
    <section className="wall">
      <MountainIllustration width={240} />
      <div className="wall__text">
        <h1 className="t-headline-small">{title}</h1>
        <p className="t-body-large muted">{kind === 'profile' ? t.wall.textProfile : t.wall.textSection}</p>
      </div>
      <ul className="wall__benefits">
        {benefits.map(([icon, text]) => (
          <li key={icon} className="wall__benefit t-body-large">
            <span className="wall__benefit-icon">
              <Icon name={icon} size={20} />
            </span>
            {text}
          </li>
        ))}
      </ul>
      <div className="wall__actions">
        <ButtonLink block to={paths.signIn(lang, next)}>
          {t.wall.register}
        </ButtonLink>
        <ButtonLink block variant="text" to={paths.signIn(lang, next)}>
          {t.wall.haveAccount} {t.wall.signIn}
        </ButtonLink>
      </div>
      <Link className="t-body-medium" to={`/${lang}/legal/terms_of_service`}>
        {t.wall.documents}
      </Link>
    </section>
  );
}
