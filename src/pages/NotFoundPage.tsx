import { StateView } from '../components/ui';
import { useI18n } from '../i18n';
import { config } from '../lib/config';
import { useMeta } from '../lib/hooks';
import { Link } from '../lib/router';
import { setHttpStatus } from '../lib/ssr';

/** Unknown address, unknown category / district slug or language prefix → HTTP 404 (BRQ-12 A8). */
export function NotFoundPage() {
  const { t, path } = useI18n();
  setHttpStatus(404);
  useMeta({ title: t('notFoundTitle'), noindex: true });
  return (
    <StateView illustration="not_found" title={t('notFoundTitle')} text={t('notFoundText')}>
      <Link className="btn btn--primary btn--block" to={path(`/${config.defaultCity}`)}>
        {t('toEvents')}
      </Link>
    </StateView>
  );
}
