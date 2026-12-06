import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from './Icon';
import { Link } from '../lib/router';
import type { Media } from '../api/types';
import celebrateSvg from '../assets/illustrations/celebrate.svg';
import emptySvg from '../assets/illustrations/empty.svg';
import notFoundSvg from '../assets/illustrations/not-found.svg';
import inviteInvalidSvg from '../assets/illustrations/invite-invalid.svg';

// ---------- Button ----------

type ButtonVariant = 'primary' | 'outlined' | 'text' | 'tonal' | 'brand' | 'destructive';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  small?: boolean;
  block?: boolean;
  loading?: boolean;
  icon?: IconName;
};

/** Shared/Button: the label hides behind a spinner while loading, size does not change. */
export function Button({
  variant = 'primary',
  small,
  block,
  loading,
  icon,
  className,
  children,
  disabled,
  type = 'button',
  onClick,
  ...rest
}: ButtonProps) {
  const classes = ['btn', `btn--${variant}`, small && 'btn--small', block && 'btn--block', className]
    .filter(Boolean)
    .join(' ');
  return (
    <button
      type={type}
      className={classes}
      disabled={disabled}
      aria-busy={loading ? 'true' : undefined}
      onClick={loading ? undefined : onClick}
      {...rest}
    >
      {loading && <span className="spinner btn__spinner" style={{ width: 18, height: 18 }} aria-hidden="true" />}
      <span className="btn__label" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        {icon && <Icon name={icon} size={20} />}
        {children}
      </span>
    </button>
  );
}

type ButtonLinkProps = {
  to: string;
  variant?: ButtonVariant;
  small?: boolean;
  block?: boolean;
  icon?: IconName;
  children: ReactNode;
  external?: boolean;
};

export function ButtonLink({ to, variant = 'primary', small, block, icon, children, external }: ButtonLinkProps) {
  const classes = ['btn', `btn--${variant}`, small && 'btn--small', block && 'btn--block'].filter(Boolean).join(' ');
  const inner = (
    <>
      {icon && <Icon name={icon} size={20} />}
      {children}
    </>
  );
  if (external) {
    return (
      <a className={classes} href={to} target="_blank" rel="noopener noreferrer">
        {inner}
      </a>
    );
  }
  return (
    <Link className={classes} to={to}>
      {inner}
    </Link>
  );
}

// ---------- Status label ----------

export type Tone = 'neutral' | 'info' | 'warning' | 'error' | 'success' | 'outlined';

export function StatusLabel({ tone = 'neutral', icon, children }: { tone?: Tone; icon?: IconName; children: ReactNode }) {
  return (
    <span className={`status status--${tone}`}>
      {icon && <Icon name={icon} size={16} />}
      {children}
    </span>
  );
}

// ---------- Avatar ----------

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((p) => Array.from(p)[0] ?? '');
  return letters.join('').toUpperCase() || '·';
}

export function Avatar({ name, media, size = 40 }: { name: string; media?: Media | null; size?: 32 | 40 | 56 | 80 }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={`avatar avatar--${size}`} aria-hidden="true">
      {media?.url && !failed ? <img src={media.url} alt="" onError={() => setFailed(true)} /> : initials(name)}
    </span>
  );
}

// ---------- Spinner / loading ----------

export function Loading({ label }: { label: string }) {
  return (
    <div className="loading-block" role="status" aria-live="polite">
      <span className="spinner spinner--large" aria-hidden="true" />
      <span className="visually-hidden">{label}</span>
    </div>
  );
}

// ---------- Dialog ----------

type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  icon?: IconName | null;
  children?: ReactNode;
  actions?: ReactNode;
  align?: 'center' | 'left';
};

/** Shared/Dialog: modal with focus trap-lite, Escape closes, focus returns to the opener. */
export function Dialog({ open, onClose, title, icon = 'info', children, actions, align = 'center' }: DialogProps) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && ref.current) {
        const focusables = ref.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    setTimeout(() => {
      const target = ref.current?.querySelector<HTMLElement>('[data-autofocus], button, input, a[href]');
      target?.focus();
    }, 0);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      (opener.current as HTMLElement | null)?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        className={`dialog${align === 'left' ? ' dialog--left' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        {icon && (
          <span className="dialog__icon" style={align === 'left' ? { alignSelf: 'center' } : undefined}>
            <Icon name={icon} size={28} />
          </span>
        )}
        <h2 id={titleId} className="t-headline-small" style={align === 'left' ? { textAlign: 'center' } : undefined}>
          {title}
        </h2>
        {children}
        {actions && <div className="dialog__actions">{actions}</div>}
      </div>
    </div>,
    document.body,
  );
}

// ---------- Toast (Snackbar) ----------

const ToastContext = createContext<(message: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback((text: string) => {
    setMessage(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(null), 4000);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" role="status">
        {message && <div className="toast">{message}</div>}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

// ---------- States ----------

export function StateView({
  illustration,
  title,
  text,
  children,
}: {
  illustration?: ReactNode;
  title: string;
  text?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="state">
      {illustration}
      <h1 className="t-title-large">{title}</h1>
      {text && <p className="t-body-medium muted">{text}</p>}
      {children}
    </section>
  );
}

// ---------- Illustrations (Figma «Shared/Illustration/Status», exported SVG assets) ----------

type IllustrationType = 'celebrate' | 'empty' | 'notFound' | 'inviteInvalid';

// Placement of each scene inside its frame, as in the Figma component: the outer box is the
// scene group, the inner one compensates for the stroke overflow of the exported SVG.
const ILLUSTRATIONS: Record<IllustrationType, { src: string; outer: string; inner: string }> = {
  celebrate: { src: celebrateSvg, outer: '16.67% 12.5%', inner: '-1.04% -0.69%' },
  empty: { src: emptySvg, outer: '22.22% 12.5% 16.67% 12.5%', inner: '-1.14% -0.69%' },
  notFound: { src: notFoundSvg, outer: '25.56% 15% 20% 16.67%', inner: '-1.91% -3.2% -5.36% -1.14%' },
  inviteInvalid: { src: inviteInvalidSvg, outer: '35.04% 11.85% 16.67% 12.12%', inner: '-1.76% -0.27% -2.16% -0.42%' },
};

/** Status scene, 4:3. StateView uses 160×120 (Figma Shared/StateView); the registration wall 240×180. */
export function Illustration({ type, width = 160 }: { type: IllustrationType; width?: number }) {
  const scene = ILLUSTRATIONS[type];
  return (
    <span className="illustration" style={{ width, height: (width * 3) / 4 }} aria-hidden="true">
      <span className="illustration__group" style={{ inset: scene.outer }}>
        <span className="illustration__group" style={{ inset: scene.inner }}>
          <img src={scene.src} alt="" />
        </span>
      </span>
    </span>
  );
}

/** Registration wall and "nothing here" scenes (Figma: mountain with a flag, type Celebrate). */
export function MountainIllustration({ width }: { width?: number }) {
  return <Illustration type="celebrate" width={width} />;
}

/** Empty list or category (Figma: bench under a street lamp, type Empty). */
export function EmptyIllustration() {
  return <Illustration type="empty" />;
}

/** "Not found" (Figma: folded map with a magnifier). */
export function MapSearchIllustration() {
  return <Illustration type="notFound" />;
}

/** "Invitation no longer valid" (Figma: torn ticket). */
export function InviteInvalidIllustration() {
  return <Illustration type="inviteInvalid" />;
}

export function Divider() {
  return <hr className="divider" />;
}
