import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { Dialog } from './ui';

/**
 * "Open in the app" dialog (BRQ-12 A13, R12, AC17). The web never creates events, sends chat
 * messages or edits the profile; these actions hand off to the app. On a phone with a configured
 * deep-link prefix the dialog offers to open the app on the same place.
 */

const APP_STORE_URL = import.meta.env.VITE_APP_STORE_URL || 'https://apps.apple.com/';
const GOOGLE_PLAY_URL = import.meta.env.VITE_GOOGLE_PLAY_URL || 'https://play.google.com/store/';
const DEEP_LINK_PREFIX = import.meta.env.VITE_APP_DEEP_LINK_PREFIX || '';

export const storeLinks = { appStore: APP_STORE_URL, googlePlay: GOOGLE_PLAY_URL };

/** App routes used as deep-link targets. */
export type HandoffTarget =
  | { kind: 'create' }
  | { kind: 'event'; eventId: string }
  | { kind: 'chat'; eventId?: string; chatId?: string }
  | { kind: 'profile-edit' }
  | { kind: 'settings' }
  | { kind: 'other'; path?: string };

function deepLinkPath(target: HandoffTarget): string {
  switch (target.kind) {
    case 'create':
      return 'create';
    case 'event':
      return `e/${target.eventId}`;
    case 'chat':
      return target.chatId ? `chats/${target.chatId}` : target.eventId ? `e/${target.eventId}/chat` : 'my-events';
    case 'profile-edit':
      return 'me/edit';
    case 'settings':
      return 'me/settings';
    default:
      return target.path ?? '';
  }
}

function isMobile(): boolean {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

const HandoffContext = createContext<(target: HandoffTarget) => void>(() => {});

export function HandoffProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [target, setTarget] = useState<HandoffTarget | null>(null);
  const open = useCallback((next: HandoffTarget) => setTarget(next), []);
  const close = useCallback(() => setTarget(null), []);

  const deepLink = useMemo(
    () => (target && DEEP_LINK_PREFIX && isMobile() ? `${DEEP_LINK_PREFIX}${deepLinkPath(target)}` : null),
    [target],
  );
  const ios = typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Macintosh/i.test(navigator.userAgent);

  // The store of the visitor's platform is the primary button (Figma: «Откройте в приложении»).
  const google = (
    <a
      key="gp"
      className={`btn ${ios ? 'btn--outlined' : 'btn--primary'}`}
      href={GOOGLE_PLAY_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      {t.handoff.googlePlay}
    </a>
  );
  const apple = (
    <a
      key="as"
      className={`btn ${ios ? 'btn--primary' : 'btn--outlined'}`}
      href={APP_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      {t.handoff.appStore}
    </a>
  );

  return (
    <HandoffContext.Provider value={open}>
      {children}
      <Dialog
        open={!!target}
        onClose={close}
        title={t.handoff.title}
        actions={ios ? [google, apple] : [apple, google]}
      >
        <p className="t-body-medium muted">{t.handoff.text}</p>
        {deepLink && (
          <a className="btn btn--brand btn--block" href={deepLink} data-autofocus>
            {t.handoff.openApp}
          </a>
        )}
      </Dialog>
    </HandoffContext.Provider>
  );
}

export function useHandoff() {
  return useContext(HandoffContext);
}
