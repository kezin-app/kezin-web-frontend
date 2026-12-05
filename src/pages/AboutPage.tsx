// «О проекте» from the site footer (Figma Product/Desktop/Footer).
import { StoreButtons } from '../components/ui';
import { useI18n } from '../i18n';
import { config } from '../lib/config';
import { useMeta } from '../lib/hooks';
import { Link } from '../lib/router';

export function AboutPage() {
  const { t, path } = useI18n();
  useMeta({ title: t('aboutTitle'), description: t('aboutText'), alternatePath: '/about' });
  return (
    <div className="content content--reading">
      <h1 className="t-headline">{t('aboutTitle')}</h1>
      <p className="t-body-l">{t('aboutText')}</p>
      <div className="btn-row">
        <Link className="btn btn--primary" to={path(`/${config.defaultCity}`)}>
          {t('toEvents')}
        </Link>
        <Link className="btn btn--outline" to={path('/legal')}>
          {t('docsAndRules')}
        </Link>
      </div>
      <p className="t-title-s">{t('moreInApp')}</p>
      <StoreButtons />
    </div>
  );
}
