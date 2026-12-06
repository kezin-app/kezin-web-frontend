import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import { LANGS, rememberLang, useI18n, type Lang } from '../i18n';
import { getDict } from '../i18n';
import { useCatalog } from '../lib/catalog';
import { paths, switchLangPath } from '../lib/paths';
import { Link, useRouter } from '../lib/router';
import { useHandoff } from './Handoff';
import { Icon } from './Icon';

export type Section = 'feed' | 'myEvents' | 'notifications' | 'profile' | null;

/** Same sections and order as the app: Feed · My events · ⊕ · Notifications · Profile (BRQ-12 S5, R14). */
export function Layout({ section, children }: { section: Section; children: ReactNode }) {
  return (
    <div className="app">
      <a className="visually-hidden" href="#main">
        Skip to content
      </a>
      <DesktopHeader section={section} />
      <MobileTopBar />
      <main id="main" className="page">
        <div className="page__content">{children}</div>
      </main>
      <Footer />
      <BottomNav section={section} />
    </div>
  );
}

function useNavTargets() {
  const { lang } = useI18n();
  const { defaultCity } = useCatalog();
  return {
    feed: paths.feed(lang, defaultCity?.slug ?? 'almaty'),
    myEvents: paths.myEvents(lang),
    notifications: paths.notifications(lang),
    profile: paths.me(lang),
  };
}

function useCreateAction() {
  const { signedIn } = useAuth();
  const openHandoff = useHandoff();
  const { navigate, location } = useRouter();
  const { lang } = useI18n();
  // A13: for a guest ⊕ first opens web sign-in, then the dialog.
  return () => {
    if (signedIn) openHandoff({ kind: 'create' });
    else navigate(paths.signIn(lang, location.pathname + location.search, { handoff: 'create' }));
  };
}

function DesktopHeader({ section }: { section: Section }) {
  const { t, lang } = useI18n();
  const { signedIn, unreadNotifications, unreadChats } = useAuth();
  const { location } = useRouter();
  const targets = useNavTargets();
  const onCreate = useCreateAction();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const tab = (key: Exclude<Section, null>, label: string, badge?: ReactNode) => (
    <Link className="nav-tab" to={targets[key]} aria-current={section === key ? 'page' : undefined}>
      {label}
      {badge}
    </Link>
  );

  return (
    <header className={`header${scrolled ? ' header--scrolled' : ''}`}>
      <Link className="logo" to={targets.feed} aria-label={t.nav.home}>
        kezin
      </Link>
      <nav className="nav-tabs" aria-label={t.nav.main}>
        {tab('feed', t.nav.feed)}
        {tab('myEvents', t.nav.myEvents, signedIn && unreadChats > 0 ? <span className="dot-badge" aria-label={String(unreadChats)} /> : null)}
        {tab(
          'notifications',
          t.nav.notifications,
          signedIn && unreadNotifications > 0 ? <span className="dot-badge" aria-label={String(unreadNotifications)} /> : null,
        )}
        {tab('profile', t.nav.profile)}
      </nav>
      <div className="header__spacer" />
      <LanguageSwitcher />
      <button type="button" className="btn btn--primary" onClick={onCreate}>
        <Icon name="plus" size={20} />
        {t.nav.create}
      </button>
      {!signedIn && (
        <Link
          className="btn btn--outlined"
          to={paths.signIn(lang, location.pathname.endsWith('/sign-in') ? undefined : location.pathname + location.search)}
        >
          {t.nav.signIn}
        </Link>
      )}
    </header>
  );
}

function MobileTopBar() {
  const { t, lang } = useI18n();
  const { signedIn } = useAuth();
  const { location } = useRouter();
  const targets = useNavTargets();
  return (
    <div className="topbar">
      <Link className="logo" to={targets.feed} aria-label={t.nav.home}>
        kezin
      </Link>
      <div className="row-8">
        <LanguageSwitcher />
        {!signedIn && !location.pathname.endsWith('/sign-in') && (
          <Link className="btn btn--outlined btn--small" to={paths.signIn(lang, location.pathname + location.search)}>
            {t.nav.signIn}
          </Link>
        )}
      </div>
    </div>
  );
}

function BottomNav({ section }: { section: Section }) {
  const { t } = useI18n();
  const { signedIn, unreadNotifications, unreadChats } = useAuth();
  const targets = useNavTargets();
  const onCreate = useCreateAction();

  const item = (key: Exclude<Section, null>, icon: 'home' | 'calendar' | 'bell' | 'person', label: string, badge = 0) => (
    <Link className="bottom-nav__item" to={targets[key]} aria-current={section === key ? 'page' : undefined}>
      <span className="bottom-nav__icon">
        <Icon name={icon} filled={section === key && icon === 'home'} />
        {signedIn && badge > 0 && <span className="dot-badge" />}
      </span>
      {label}
    </Link>
  );

  return (
    <nav className="bottom-nav" aria-label={t.nav.main}>
      {item('feed', 'home', t.nav.feed)}
      {item('myEvents', 'calendar', t.nav.myEvents, unreadChats)}
      <button type="button" className="bottom-nav__create" onClick={onCreate}>
        <span className="bottom-nav__fab">
          <Icon name="plus" size={28} />
        </span>
        {t.nav.create}
      </button>
      {item('notifications', 'bell', t.nav.notifications, unreadNotifications)}
      {item('profile', 'person', t.nav.profile)}
    </nav>
  );
}

export function LanguageSwitcher() {
  const { t, lang } = useI18n();
  const { location, navigate } = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (next: Lang) => {
    setOpen(false);
    rememberLang(next);
    if (next !== lang) navigate(switchLangPath(location.pathname, location.search, next), { replace: true });
  };

  return (
    <div className="menu-anchor" ref={ref}>
      <button
        type="button"
        className="btn btn--text"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t.nav.language}: ${t.langName}`}
        onClick={() => setOpen((v) => !v)}
      >
        {t.langShort}
        <Icon name="chevronDown" size={20} />
      </button>
      {open && (
        <ul className="menu" role="menu">
          {LANGS.map((l) => {
            const d = getDict(l);
            return (
              <li key={l} role="none">
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={l === lang}
                  className="menu__item"
                  lang={l}
                  onClick={() => choose(l)}
                >
                  {d.langName}
                  {l === lang && <Icon name="check" size={18} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Footer() {
  const { t, lang } = useI18n();
  const doc = (type: string) => `/${lang}/legal/${type}`;
  return (
    <footer className="footer">
      <div className="footer__brand">
        <span className="logo">kezin</span>
        <span className="t-title-large">{t.footer.tagline}</span>
      </div>
      <div className="t-body-small footer__links">
        <Link to={doc('community_rules')}>{t.footer.rules}</Link>
        <span aria-hidden="true">·</span>
        <Link to={doc('terms_of_service')}>{t.footer.terms}</Link>
        <span aria-hidden="true">·</span>
        <Link to={doc('privacy_policy')}>{t.footer.privacy}</Link>
        <span aria-hidden="true">·</span>
        <a href="mailto:support@kezin.kz">{t.footer.support}</a>
      </div>
      <p className="t-body-small muted">{t.footer.copyright(new Date().getFullYear())}</p>
    </footer>
  );
}
