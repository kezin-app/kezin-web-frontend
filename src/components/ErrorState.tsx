import { isApiError } from '../api/client';
import { useI18n } from '../i18n';
import { useCatalog } from '../lib/catalog';
import { useDocumentMeta } from '../lib/meta';
import { paths } from '../lib/paths';
import { Icon } from './Icon';
import { Button, ButtonLink, MapSearchIllustration, StateView } from './ui';

/** Full-screen states of BRQ-12 page 07 «Общее»: server error, too many requests, offline. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t, lang } = useI18n();
  const status = isApiError(error) ? error.status : -1;
  let title = t.errors.generic;
  let text: string | undefined;
  if (status === 429) {
    title = t.errors.rateLimited;
    text = t.errors.rateLimitedText;
  } else if (status >= 500) {
    title = t.errors.server;
    text = t.errors.serverText;
  } else if (status === 0) {
    title = t.errors.network;
  } else if (isApiError(error) && error.message) {
    text = error.message;
  }
  useDocumentMeta({ title: `${title} — Kezin`, noindex: true, lang });
  return (
    <StateView
      illustration={
        <span className="dialog__icon">
          <Icon name="warning" size={28} />
        </span>
      }
      title={title}
      text={text}
    >
      {onRetry && (
        <Button block onClick={onRetry}>
          {t.common.retry}
        </Button>
      )}
    </StateView>
  );
}

/** 404 page (BRQ-12 A3, A8). The SPA cannot set the HTTP status; see README. */
export function NotFoundState({ kind = 'page' }: { kind?: 'page' | 'event' }) {
  const { t, lang } = useI18n();
  const { defaultCity } = useCatalog();
  const title = kind === 'event' ? t.event.notFoundTitle : t.errors.notFoundTitle;
  useDocumentMeta({ title: `${title} — Kezin`, noindex: true, lang });
  return (
    <StateView
      illustration={<MapSearchIllustration />}
      title={title}
      text={kind === 'event' ? t.event.notFoundText : t.errors.notFoundText}
    >
      <ButtonLink block to={paths.feed(lang, defaultCity?.slug ?? 'almaty')}>
        {t.common.toEvents}
      </ButtonLink>
    </StateView>
  );
}
