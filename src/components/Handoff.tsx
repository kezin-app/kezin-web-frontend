// "Open in the app" dialog (BRQ-12 A13). Creating events, chats and profile editing
// never happen on the web: the site hands the user off to the app instead (R12).
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { config } from '../lib/config';
import { Dialog } from './Dialog';
import { Icon } from './Icon';

export type HandoffReason = 'create' | 'chat' | 'profile' | 'join' | 'generic';

interface HandoffRequest {
  reason: HandoffReason;
  /** App route, e.g. "event/123" → kezin://event/123 */
  appPath: string;
  /** Extra button, e.g. "Sign in on the site" for a guest who wants to join. */
  extra?: { label: string; onClick: () => void };
}

const HandoffContext = createContext<(req: HandoffRequest) => void>(() => undefined);

export function useHandoff() {
  return useContext(HandoffContext);
}

export function HandoffProvider({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<HandoffRequest | null>(null);
  const open = useCallback((r: HandoffRequest) => setReq(r), []);
  const close = useCallback(() => setReq(null), []);
  return (
    <HandoffContext.Provider value={open}>
      {children}
      {req && <HandoffDialog req={req} onClose={close} />}
    </HandoffContext.Provider>
  );
}

function HandoffDialog({ req, onClose }: { req: HandoffRequest; onClose: () => void }) {
  const { t } = useI18n();
  const text = {
    create: t('handoffCreate'),
    chat: t('handoffChat'),
    profile: t('handoffProfile'),
    join: t('handoffJoin'),
    generic: t('handoffGeneric'),
  }[req.reason];

  // Figma «Откройте в приложении»: round info icon, text, Google Play (outlined) + App Store (primary).
  return (
    <Dialog title={t('handoffTitle2')} onClose={onClose} icon="info">
      <p className="dialog__text">
        {req.reason === 'join' ? text : t('handoffText2')}
      </p>
      <a className="btn btn--text" href={`${config.deepLinkBase}${req.appPath}`}>
        <Icon name="open_in_new" size={20} />
        {t('handoffOpen')}
      </a>
      <div className="dialog__actions">
        <a className="btn btn--outline" href={config.googlePlayUrl} target="_blank" rel="noopener noreferrer">
          {t('googlePlay')}
        </a>
        <a className="btn btn--primary" href={config.appStoreUrl} target="_blank" rel="noopener noreferrer">
          {t('appStore')}
        </a>
      </div>
      {req.extra && (
        <button
          type="button"
          className="btn btn--outline btn--block"
          onClick={() => {
            onClose();
            req.extra?.onClick();
          }}
        >
          {req.extra.label}
        </button>
      )}
      <button type="button" className="btn btn--text" onClick={onClose}>
        {t('notNow')}
      </button>
    </Dialog>
  );
}
