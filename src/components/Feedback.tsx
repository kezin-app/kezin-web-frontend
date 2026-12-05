// Feedback patterns from the design system (Figma 01 · Global Rules, block 13 B):
// Snackbar — short result of an action (desktop bottom-left, mobile above the navigation);
// Banner — page-level notice (Shared/Banner, variant B); Skeleton — first load of content.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { Icon, type IconName } from './Icon';

// ---- Snackbar --------------------------------------------------------------

type SnackAction = { label: string; onClick: () => void };
type Show = (text: string, action?: SnackAction) => void;
const SnackbarContext = createContext<Show>(() => undefined);

export function useSnackbar(): Show {
  return useContext(SnackbarContext);
}

/** Snackbar: Inverse Surface, action in Tertiary Container (Figma «Нет соединения … Повторить»). */
export function SnackbarProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [snack, setSnack] = useState<{ text: string; action?: SnackAction } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback<Show>((text, action) => {
    if (timer.current) clearTimeout(timer.current);
    setSnack({ text, action });
    timer.current = setTimeout(() => setSnack(null), action ? 10000 : 5000); // 4–10 s, one message at a time
  }, []);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  // Lost connection → snackbar with «Повторить» (Figma «Состояния · офлайн»).
  useEffect(() => {
    const onOffline = () => show(t('offlineSnack'), { label: t('retry'), onClick: () => window.location.reload() });
    window.addEventListener('offline', onOffline);
    return () => window.removeEventListener('offline', onOffline);
  }, [show, t]);
  return (
    <SnackbarContext.Provider value={show}>
      {children}
      <div className="snackbar-host" role="status" aria-live="polite">
        {snack && (
          <div className="snackbar">
            <span>{snack.text}</span>
            {snack.action && (
              <button
                type="button"
                className="snackbar__action"
                onClick={() => {
                  setSnack(null);
                  snack.action?.onClick();
                }}
              >
                {snack.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </SnackbarContext.Provider>
  );
}

// ---- Banner (Shared/Banner, variant B) ------------------------------------

interface BannerProps {
  icon?: IconName;
  title: string;
  action?: { label: string; onClick: () => void };
  onDismiss?: () => void;
  tone?: 'info' | 'warning';
}

export function Banner({ icon = 'info', title, action, onDismiss, tone = 'info' }: BannerProps) {
  const { t } = useI18n();
  return (
    <div className={`banner banner--${tone}`} role="status">
      <Icon name={icon} size={20} className="banner__icon" />
      <span className="banner__title">{title}</span>
      {action && (
        <button type="button" className="btn btn--text btn--small btn--brand-text banner__action" onClick={action.onClick}>
          {action.label}
        </button>
      )}
      {onDismiss && (
        <button type="button" className="icon-btn icon-btn--small" aria-label={t('close')} onClick={onDismiss}>
          <Icon name="close" size={18} />
        </button>
      )}
    </div>
  );
}

// ---- Skeleton (first load, block 13 B6: no full-screen spinner) ------------

export function SkeletonCards({ count = 6 }: { count?: number }) {
  const { t } = useI18n();
  return (
    <div className="cards" aria-busy="true" aria-label={t('loading')}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="skeleton skeleton-card" aria-hidden="true" />
      ))}
    </div>
  );
}

export function SkeletonList({ count = 4 }: { count?: number }) {
  const { t } = useI18n();
  return (
    <div className="content" aria-busy="true" aria-label={t('loading')}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="skeleton skeleton-row" aria-hidden="true" />
      ))}
    </div>
  );
}

export function SkeletonPage() {
  const { t } = useI18n();
  return (
    <div className="content" aria-busy="true" aria-label={t('loading')}>
      <span className="skeleton skeleton--title" />
      <span className="skeleton skeleton--line" />
      <span className="skeleton skeleton--line skeleton--mid" />
      <span className="skeleton skeleton--block" />
    </div>
  );
}
