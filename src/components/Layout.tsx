// Page frame with the main navigation (BRQ-12 S5, R14):
// desktop ≥ 1024 px — header; mobile — the app's bottom bar. Same sections and order as the app:
// Feed · My events · ⊕ · Notifications · Profile. There is no Chats section.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Lang } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { LANGS, rememberLang, useI18n } from '../i18n';
import { config } from '../lib/config';
import { Link, navigate, useLocation } from '../lib/router';
import { Icon, type IconName } from './Icon';
import { useHandoff } from './Handoff';
import { StateView } from './ui';
import { SessionExpiredDialog } from './AccountDialogs';
import { Banner } from './Feedback';
import { isOlder, useAppConfig } from '../lib/appConfig';
import { track } from '../lib/analytics';

type Section = 'feed' | 'myEvents' | 'notifications' | 'profile' | null;

/** Screen name for anonymous analytics (BRQ-14 S4): no ids, only the kind of page. */
function screenName(pathname: string): string {
  const seg = pathname.split('/').filter(Boolean);
  const kind = seg[1] ?? '';
  const named: Record<string, string> = { e: 'event', i: 'private_link', u: 'profile_link', 'sign-in': 'sign_in', about: 'about', 'my-events': 'my_events', notifications: 'notifications', me: 'profile', legal: 'legal', complaint: 'complaint' };
  if (named[kind]) return named[kind];
  return seg.length >= 3 ? 'category' : 'feed';
}

function activeSection(pathname: string): Section {
  const seg = pathname.split('/').filter(Boolean)[1];
  if (seg === 'my-events') return 'myEvents';
  if (seg === 'notifications') return 'notifications';
  if (seg === 'me') return 'profile';
  if (seg === 'sign-in' || seg === 'u' || seg === 'legal' || seg === 'complaint' || seg === 'about') return null;
  return 'feed';
}

export function Layout({ children }: { children: ReactNode }) {
  const { t, path } = useI18n();
  const { signedIn, badges } = useAuth();
  const { pathname, search, href } = useLocation();
  const handoff = useHandoff();
  const active = activeSection(pathname);
  const feedPath = path(`/${config.defaultCity}`);

  useEffect(() => track('screen_view', { screen: screenName(pathname) }), [pathname]);

  // ⊕ hands off to the app; a guest signs in on the web first (A13).
  const onCreate = () => {
    if (signedIn) handoff({ reason: 'create', appPath: 'create' });
    else navigate(`${path('/sign-in')}?next=${encodeURIComponent(`${pathname}?handoff=create`)}`);
  };

  // Back from sign-in with ?handoff=create → show the dialog once.
  useEffect(() => {
    if (search.get('handoff') === 'create' && signedIn) {
      search.delete('handoff');
      const qs = search.toString();
      navigate(`${pathname}${qs ? `?${qs}` : ''}`, { replace: true });
      handoff({ reason: 'create', appPath: 'create' });
    }
    // runs when the address or the sign-in state changes
  }, [href, signedIn]); // eslint-disable-line react-hooks/exhaustive-deps

  const items: { key: Exclude<Section, null>; label: string; to: string; icon: IconName; iconActive: IconName; badge?: number }[] = [
    { key: 'feed', label: t('navFeed'), to: feedPath, icon: 'feed_outline', iconActive: 'feed_filled' },
    { key: 'myEvents', label: t('navMyEvents'), to: path('/my-events'), icon: 'plans_outline', iconActive: 'plans_filled', badge: badges.myEvents },
    { key: 'notifications', label: t('navNotifications'), to: path('/notifications'), icon: 'bell', iconActive: 'bell', badge: badges.notifications },
    { key: 'profile', label: t('navProfile'), to: path('/me'), icon: 'profile_outline', iconActive: 'profile_filled' },
  ];
  const [feed, myEvents, notifications, profile] = items;
  const signInHref = `${path('/sign-in')}?next=${encodeURIComponent(href)}`;

  // Sign-in and registration have their own frame (Figma 09 · BRQ-01 S10).
  if (pathname.split('/')[2] === 'sign-in') return <AuthLayout>{children}</AuthLayout>;

  // Desktop (Product/Desktop/Header): text tabs without icons, the active one underlined; count badges.
  const tab = (item: (typeof items)[number]) => (
    <Link key={item.key} to={item.to} className={`nav-tab${active === item.key ? ' is-active' : ''}`} aria-current={active === item.key ? 'page' : undefined}>
      {item.label}
      {!!item.badge && signedIn && <span className="dot-badge" aria-label={String(item.badge)} />}
    </Link>
  );

  // Mobile (Product/Mobile/BottomNavigation): icon + label, dot badges, ⊕ raised in the middle.
  const bottomItem = (item: (typeof items)[number]) => (
    <Link key={item.key} to={item.to} className={`nav-bottom__item${active === item.key ? ' is-active' : ''}`} aria-current={active === item.key ? 'page' : undefined}>
      <span className="nav-icon">
        <Icon name={active === item.key ? item.iconActive : item.icon} />
        {!!item.badge && signedIn && <span className="dot-badge" aria-label={String(item.badge)} />}
      </span>
      <span className="nav-label">{item.label}</span>
    </Link>
  );

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        {t('navFeed')} ↓
      </a>
      {config.useMocks && <div className="demo-banner">{t('demoBanner')}</div>}

      <header className="topbar">
        <div className="topbar__inner">
          <Link to={feedPath} className="wordmark" aria-label="Kezin">
            kezin
          </Link>

          <nav className="nav-tabs" aria-label={t('navMain')}>
            {tab(feed)}
            {tab(myEvents)}
            {tab(notifications)}
            {tab(profile)}
          </nav>

          <div className="topbar__end">
            <LanguageMenu />
            <button type="button" className="btn btn--primary topbar__create" onClick={onCreate}>
              <Icon name="add" size={20} />
              {t('navCreate')}
            </button>
            {!signedIn && (
              <Link to={signInHref} className="btn btn--outline topbar__signin">
                {t('navSignIn')}
              </Link>
            )}
          </div>
        </div>
      </header>

      <SiteBanners />

      <main className="main" id="main">
        <MaintenanceGate>{children}</MaintenanceGate>
      </main>

      <SiteFooter />
      <SessionExpiredDialog />

      <nav className="nav-bottom" aria-label={t('navMain')}>
        {bottomItem(feed)}
        {bottomItem(myEvents)}
        <button type="button" className="nav-bottom__item nav-bottom__create" onClick={onCreate}>
          <span className="create-fab">
            <Icon name="add" size={28} />
          </span>
          <span className="nav-label">{t('navCreate')}</span>
        </button>
        {bottomItem(notifications)}
        {bottomItem(profile)}
      </nav>
    </div>
  );
}

/** BRQ-01 S10 desktop: «kezin» + «RU · KZ · EN», form column on the left, brand panel on the right. */
function AuthLayout({ children }: { children: ReactNode }) {
  const { t, lang, path } = useI18n();
  const { pathname, search } = useLocation();
  const codes: Record<Lang, string> = { ru: 'RU', kk: 'KZ', en: 'EN' };
  const rest = pathname.split('/').slice(2).join('/');
  const qs = search.toString();
  return (
    <div className="auth">
      {config.useMocks && <div className="demo-banner">{t('demoBanner')}</div>}
      <header className="auth__header">
        <Link to={path(`/${config.defaultCity}`)} className="wordmark" aria-label="Kezin">
          kezin
        </Link>
        <nav className="auth__langs" aria-label={t('language')}>
          {(['ru', 'kk', 'en'] as Lang[]).map((l, i) => (
            <span key={l}>
              {i > 0 && <span aria-hidden="true"> · </span>}
              <Link to={`/${l}/${rest}${qs ? `?${qs}` : ''}`} className={l === lang ? 'is-active' : ''} aria-current={l === lang ? 'true' : undefined} replace onClick={() => rememberLang(l)}>
                {codes[l]}
              </Link>
            </span>
          ))}
        </nav>
      </header>
      <main className="auth__body" id="main">
        <div className="auth__form">
          <MaintenanceGate>{children}</MaintenanceGate>
        </div>
        <aside className="auth__panel" aria-hidden="true">
          <img className="auth__hero" src="/auth-hero.png" alt="" width={392} height={340} />
          <p className="auth__slogan">
            {t('heroTitle1')}
            <span>{t('heroTitle2')}</span>
          </p>
          <p>{t('heroText')}</p>
        </aside>
      </main>
      <SessionExpiredDialog />
    </div>
  );
}

/** Product/Desktop/Footer: wordmark + tagline, «О проекте · Правила сообщества · Поддержка», documents (BRQ-14), ©. */
function SiteFooter() {
  const { t, path } = useI18n();
  const links = [
    { label: t('footerAbout'), to: path('/about') },
    { label: t('docCommunity'), to: path('/legal?type=community_rules') },
    { label: t('footerSupport'), to: path('/complaint') },
    { label: t('allDocuments'), to: path('/legal') },
  ];
  return (
    <footer className="footer">
      <div className="footer__inner">
        <p className="footer__brand">
          <span className="wordmark">kezin</span>
          <span className="footer__tagline">{t('footerTagline')}</span>
        </p>
        <div className="footer__meta">
          <nav className="footer__links" aria-label={t('footerDocuments')}>
            {links.map((l, i) => (
              <span key={l.to}>
                {i > 0 && (
                  <span className="footer__sep" aria-hidden="true">
                    ·
                  </span>
                )}
                <Link to={l.to}>{l.label}</Link>
              </span>
            ))}
          </nav>
          <p>{t('footerCopyright')}</p>
        </div>
      </div>
    </footer>
  );
}

/** Language button (Shared/Button/Text «RU» + Expand More) with a Selection menu titled «Язык» (BRQ-12 S4 step 3). */
function LanguageMenu() {
  const { t, lang } = useI18n();
  const { pathname, search } = useLocation();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const names: Record<Lang, string> = { kk: t('langKk'), ru: t('langRu'), en: t('langEn') };
  const codes: Record<Lang, string> = { kk: 'KZ', ru: 'RU', en: 'EN' };

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const change = (next: Lang) => {
    setOpen(false);
    rememberLang(next);
    const rest = pathname.split('/').slice(2).join('/');
    const qs = search.toString();
    navigate(`/${next}${rest ? `/${rest}` : ''}${qs ? `?${qs}` : ''}`, { replace: true });
  };

  return (
    <div className="lang" ref={box}>
      <button
        type="button"
        className="btn btn--text lang__button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${names[lang]}. ${t('chooseLanguage')}`}
        onClick={() => setOpen((o) => !o)}
      >
        {codes[lang]}
        <Icon name={open ? 'expand_less' : 'expand_more'} size={20} />
      </button>
      {open && (
        <div className="menu" role="menu" aria-label={t('language')}>
          <p className="menu__title">{t('language')}</p>
          {LANGS.map((l) => (
            <button key={l} type="button" role="menuitemradio" aria-checked={l === lang} className={`menu__item${l === lang ? ' is-selected' : ''}`} onClick={() => change(l)}>
              <span>{names[l]}</span>
              {l === lang && <Icon name="check" size={20} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** "New version — refresh the page" and the planned-maintenance banner (BRQ-01 S9 steps 4–5). */
function SiteBanners() {
  const { t, date, time } = useI18n();
  const cfg = useAppConfig();
  const [dismissed, setDismissed] = useState<string[]>([]);
  useEffect(() => {
    try {
      setDismissed(JSON.parse(sessionStorage.getItem('kezin.banners') ?? '[]') as string[]);
    } catch {
      /* ignore */
    }
  }, []);
  const dismiss = (id: string) => {
    const next = [...dismissed, id];
    setDismissed(next);
    try {
      sessionStorage.setItem('kezin.banners', JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };
  if (!cfg) return null;

  const gate = cfg.version_gate;
  const showUpdate = gate.update !== 'none' && isOlder(config.appVersion, gate.latest_version) && !dismissed.includes(`v${gate.latest_version}`);
  const m = cfg.maintenance;
  const now = Date.now();
  const maintId = m ? `m${m.starts_at}` : '';
  const showMaint = !!m && !m.is_active && now >= new Date(m.starts_at).getTime() - 24 * 3600 * 1000 && now < new Date(m.ends_at).getTime() && !dismissed.includes(maintId);
  if (!showUpdate && !showMaint) return null;

  return (
    <div className="banners">
      {showUpdate && (
        <Banner
          icon="info"
          title={t('bannerUpdateWeb')}
          action={{ label: t('bannerRefresh'), onClick: () => window.location.reload() }}
          onDismiss={gate.update === 'optional' ? () => dismiss(`v${gate.latest_version}`) : undefined}
        />
      )}
      {showMaint && m && (
        <Banner
          icon="clock"
          tone="warning"
          title={t('bannerMaintenance', { date: date(m.starts_at), start: time(m.starts_at), end: time(m.ends_at) })}
          onDismiss={() => dismiss(maintId)}
        />
      )}
    </div>
  );
}

/** During a maintenance window the service is unavailable: full-screen state with "Try again". */
function MaintenanceGate({ children }: { children: ReactNode }) {
  const { t, time } = useI18n();
  const cfg = useAppConfig();
  const m = cfg?.maintenance;
  if (m?.is_active) {
    return (
      <StateView illustration="warning" title={t('maintenanceTitle', { end: time(m.ends_at) })} text={t('maintenanceText')}>
        <button type="button" className="btn btn--tonal" onClick={() => window.location.reload()}>
          {t('retry')}
        </button>
      </StateView>
    );
  }
  return <>{children}</>;
}
