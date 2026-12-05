// Small shared building blocks: loading / error / empty states, avatar, store buttons, pagination.
import type { ReactNode } from 'react';
import { ApiError } from '../api/client';
import type { Media, Pagination as PaginationData } from '../api/types';
import { useI18n } from '../i18n';
import { config } from '../lib/config';
import { Icon, type IconName } from './Icon';

/** Illustrations of the app's design system (assets/illustrations/status), used by AnswerPage states. */
export type Illustration =
  | 'age_restricted' | 'blocked' | 'celebrate' | 'empty' | 'error' | 'info' | 'invite_invalid' | 'not_found'
  | 'offline' | 'pending' | 'rate_limited' | 'server_error' | 'success' | 'update_required' | 'warning';

export function StateView({
  icon = 'status_empty',
  illustration,
  title,
  text,
  children,
}: {
  icon?: IconName;
  illustration?: Illustration;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="state">
      {illustration ? (
        <img className="state__illustration" src={`/illustrations/${illustration}.svg`} alt="" width={240} height={180} />
      ) : (
        <span className="state__icon">
          <Icon name={icon} size={40} />
        </span>
      )}
      <h2 className="state__title">{title}</h2>
      {text && <p className="state__text">{text}</p>}
      {children && <div className="state__actions">{children}</div>}
    </div>
  );
}

/** Figma «Состояния»: server error (tent), 429 (hourglass), offline — with «Обновить». */
export function ErrorState({ error, title, onRetry }: { error: unknown; title?: string; onRetry?: () => void }) {
  const { t } = useI18n();
  const status = error instanceof ApiError ? error.status : -1;
  const illustration: Illustration = status === 0 ? 'offline' : status === 429 ? 'rate_limited' : 'server_error';
  const heading = title ?? (status === 429 ? t('rateTitle') : t('errorTitle'));
  const text = status === 0 ? t('offlineSnack') : status === 429 ? t('rateText') : t('serverErrorText');
  return (
    <StateView illustration={illustration} title={heading} text={text}>
      <button type="button" className="btn btn--primary btn--block" onClick={onRetry ?? (() => window.location.reload())}>
        {t('refresh')}
      </button>
    </StateView>
  );
}

export function Avatar({ name, media, size = 40 }: { name: string; media: Media | null; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">
      {media ? <img src={media.url} alt="" width={size} height={size} /> : initials || <Icon name="person" size={size * 0.55} />}
    </span>
  );
}

export function StoreButtons() {
  const { t } = useI18n();
  return (
    <div className="stores btn-row--equal">
      <a className="btn btn--outline" href={config.appStoreUrl} target="_blank" rel="noopener noreferrer">
        {t('appStore')}
      </a>
      <a className="btn btn--outline" href={config.googlePlayUrl} target="_blank" rel="noopener noreferrer">
        {t('googlePlay')}
      </a>
    </div>
  );
}

export function Pager({ data, onPage }: { data: PaginationData; onPage: (page: number) => void }) {
  const { t } = useI18n();
  if (data.total_pages <= 1) return null;
  return (
    <nav className="pager" aria-label={t('pageOf', { page: data.page, pages: data.total_pages })}>
      <button type="button" className="btn btn--outline" disabled={!data.has_previous} onClick={() => onPage(data.page - 1)}>
        {t('prev')}
      </button>
      <span className="pager__label">{t('pageOf', { page: data.page, pages: data.total_pages })}</span>
      <button type="button" className="btn btn--outline" disabled={!data.has_next} onClick={() => onPage(data.page + 1)}>
        {t('next')}
      </button>
    </nav>
  );
}

/** Small grey pill, like the chips on the app's event card. */
export function Chip({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'info' | 'success' | 'warning' | 'error' }) {
  return <span className={`chip chip--${tone}`}>{children}</span>;
}
