// Dialogs tied to the account: risk acknowledgment before the first join (BRQ-01 S6)
// and "Session expired" when the token could not be refreshed (BRQ-01 A18, Figma 13 C4).
import { useEffect, useState } from 'react';
import { acceptRiskAck } from '../api/endpoints';
import { onSessionExpired } from '../api/client';
import type { DocumentRef } from '../api/types';
import { useI18n } from '../i18n';
import { navigate, useLocation } from '../lib/router';
import { Dialog } from './Dialog';

export function RiskAckDialog({ documents, onAccepted, onClose }: { documents: DocumentRef[]; onAccepted: () => void; onClose: () => void }) {
  const { t, path } = useI18n();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = async () => {
    setBusy(true);
    setError(null);
    try {
      await acceptRiskAck(documents);
      onAccepted();
    } catch {
      setError(t('ackSaveFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title={t('ackTitle')} onClose={onClose}>
      <p className="dialog__headline">{t('ackHeadline')}</p>
      <p className="dialog__text">{t('ackBody')}</p>
      <a className="link" href={path('/legal?type=community_rules')} target="_blank" rel="noopener noreferrer">
        {t('ackRulesLink')}
      </a>
      <label className="checkbox">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        <span>{t('ackCheckbox')}</span>
      </label>
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog__actions">
        <button type="button" className="btn btn--text" onClick={onClose}>
          {t('notNow')}
        </button>
        <button type="button" className="btn btn--primary" disabled={!checked || busy} aria-busy={busy} onClick={accept}>
          {busy ? <span className="spinner spinner--small" aria-hidden="true" /> : t('ackContinue')}
        </button>
      </div>
    </Dialog>
  );
}

/** Listens for a failed token refresh and offers to sign in again, then returns to the same page. */
export function SessionExpiredDialog() {
  const { t, path } = useI18n();
  const { href } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => onSessionExpired(() => setOpen(true)), []);
  if (!open) return null;

  return (
    <Dialog title={t('sessionExpiredTitle')} onClose={() => setOpen(false)}>
      <p className="dialog__text">{t('sessionExpiredText')}</p>
      <div className="dialog__actions">
        <button type="button" className="btn btn--text" onClick={() => setOpen(false)}>
          {t('notNow')}
        </button>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => {
            setOpen(false);
            navigate(`${path('/sign-in')}?next=${encodeURIComponent(href)}`);
          }}
        >
          {t('signInButton')}
        </button>
      </div>
    </Dialog>
  );
}
