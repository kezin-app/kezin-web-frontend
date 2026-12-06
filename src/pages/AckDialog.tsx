import { useState } from 'react';
import { isApiError } from '../api/client';
import { api } from '../api/endpoints';
import type { DocumentVersion } from '../api/types';
import { Button, Dialog } from '../components/ui';
import { useI18n } from '../i18n';

/** Risk acknowledgment before the first join (spec 104-1). Consents are checkboxes only. */
export function AckDialog({
  open,
  documents,
  onClose,
  onAccepted,
}: {
  open: boolean;
  documents: DocumentVersion[];
  onClose: () => void;
  onAccepted: () => void;
}) {
  const { t, lang } = useI18n();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.acknowledgeRisk(documents);
      setChecked(false);
      onAccepted();
    } catch (e) {
      setError(isApiError(e) && e.message ? e.message : t.errors.generic);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t.ack.title}
      icon="info"
      align="left"
      actions={
        <>
          <Button variant="outlined" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button disabled={!checked} loading={busy} onClick={accept}>
            {t.ack.accept}
          </Button>
        </>
      }
    >
      <p className="t-body-medium">{t.ack.text}</p>
      {documents.length > 0 && (
        <div className="stack-8">
          <p className="t-title-small">{t.ack.documents}</p>
          <ul className="t-body-medium" style={{ margin: 0, paddingLeft: 20 }}>
            {documents.map((d) => (
              <li key={d.document_type}>
                <a className="link" href={`/${lang}/legal/${d.document_type}`} target="_blank" rel="noopener noreferrer">
                  {t.docs[d.document_type]}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <label className="checkbox">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        <span>{t.ack.checkbox}</span>
      </label>
      {error && <p className="field__error">{error}</p>}
    </Dialog>
  );
}
