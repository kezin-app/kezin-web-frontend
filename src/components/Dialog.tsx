// Desktop/Dialog from the design system: Corner/Extra-large (28), focus is kept inside,
// Esc and a click on the backdrop close it (Figma 01 · Global Rules, 13 B3).
import { useEffect, useRef, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { Icon, type IconName } from './Icon';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Hide the close (×) button when the user must choose an action. */
  hideClose?: boolean;
  /** Centered alert with a round brand-tint icon (Figma «Записаться на встречу?», «Откройте в приложении»). */
  icon?: IconName;
}

export function Dialog({ title, onClose, children, hideClose, icon }: Props) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useRef(`dlg-${Math.random().toString(36).slice(2, 8)}`).current;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal?.();
    const onCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    dialog.addEventListener('cancel', onCancel);
    return () => dialog.removeEventListener('cancel', onCancel);
  }, [onClose]);

  return (
    <dialog ref={ref} className="dialog" aria-labelledby={titleId} onClick={(e) => e.target === ref.current && onClose()}>
      <div className={`dialog__body${icon ? ' dialog__body--center' : ''}`}>
        {icon && (
          <span className="dialog__icon" aria-hidden="true">
            <Icon name={icon} size={28} />
          </span>
        )}
        {!hideClose && !icon && (
          <button type="button" className="icon-btn dialog__close" aria-label={t('close')} onClick={onClose}>
            <Icon name="close" />
          </button>
        )}
        <h2 id={titleId} className="dialog__title">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
