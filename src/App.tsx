import { useEffect, useMemo, type ReactNode } from 'react';
import { setApiLanguage } from './api/client';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { NotFoundState } from './components/ErrorState';
import { HandoffProvider, useHandoff } from './components/Handoff';
import { Layout, type Section } from './components/Layout';
import { ButtonLink, Loading, StateView, ToastProvider } from './components/ui';
import { DEFAULT_LANG, I18nProvider, detectLang, isLang, rememberLang, useI18n, type Lang } from './i18n';
import { CatalogProvider, useCatalog } from './lib/catalog';
import { useDocumentMeta } from './lib/meta';
import { paths } from './lib/paths';
import { Redirect, RouterProvider, matchPath, useRouter } from './lib/router';
import { EventPage } from './pages/EventPage';
import { FeedPage } from './pages/FeedPage';
import { LegalPage } from './pages/LegalPage';
import { MyEventsPage } from './pages/MyEventsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { PrivateLinkPage } from './pages/PrivateLinkPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegistrationWall, type WallKind } from './pages/RegistrationWall';
import { SignInPage } from './pages/SignInPage';

export default function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <ToastProvider>
          <Routes />
        </ToastProvider>
      </AuthProvider>
    </RouterProvider>
  );
}

/** Top-level routing: everything below `/:lang/...`; links without a prefix redirect (BRQ-12 S4). */
function Routes() {
  const { location } = useRouter();
  const path = location.pathname.replace(/\/+$/, '') || '/';

  if (path === '/') return <Redirect to={`/${detectLang()}`} />;

  // Links produced by the backend and the app: https://kezin.kz/e/{id}, https://kezin.kz/i/{token}
  const bare = matchPath('/:kind/:value', path);
  if (bare && (bare.kind === 'e' || bare.kind === 'i')) {
    return <Redirect to={`/${detectLang()}/${bare.kind}/${encodeURIComponent(bare.value)}${location.search}`} />;
  }
  const bareLegal = matchPath('/legal/:type', path);
  if (bareLegal) return <Redirect to={`/${detectLang()}/legal/${bareLegal.type}`} />;

  const segment = path.split('/')[1];
  if (!isLang(segment)) {
    // Unsupported language prefix → 404 (A8), rendered in the default language.
    return (
      <LangShell lang={DEFAULT_LANG}>
        <Layout section={null}>
          <NotFoundState />
        </Layout>
      </LangShell>
    );
  }
  return (
    <LangShell lang={segment}>
      <LangRoutes lang={segment} path={path} />
    </LangShell>
  );
}

function LangShell({ lang, children }: { lang: Lang; children: ReactNode }) {
  // Set before children render so every request carries the page language.
  useMemo(() => setApiLanguage(lang), [lang]);
  useEffect(() => rememberLang(lang), [lang]);
  return (
    <I18nProvider lang={lang}>
      <CatalogProvider lang={lang}>
        <HandoffProvider>
          <HandoffFromQuery />
          {children}
        </HandoffProvider>
      </CatalogProvider>
    </I18nProvider>
  );
}

/** Opens the "Open in the app" dialog after a guest signed in from ⊕ (A13: sign-in first, then the dialog). */
function HandoffFromQuery() {
  const { location, navigate } = useRouter();
  const { signedIn } = useAuth();
  const openHandoff = useHandoff();
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('handoff') !== 'create' || !signedIn) return;
    params.delete('handoff');
    const q = params.toString();
    navigate(`${location.pathname}${q ? `?${q}` : ''}`, { replace: true });
    openHandoff({ kind: 'create' });
  }, [location.pathname, location.search, signedIn, navigate, openHandoff]);
  return null;
}

function LangRoutes({ lang, path }: { lang: Lang; path: string }) {
  const { signedIn, expired } = useAuth();
  const { location } = useRouter();
  const catalog = useCatalog();

  const page = (section: Section, content: ReactNode) => <Layout section={section}>{content}</Layout>;

  // Signed-in sections: wall for guests (A14); after the session expired, sign-in then the same page (A15).
  const signedInOnly = (section: Section, wall: WallKind, content: ReactNode) => {
    if (signedIn) return page(section, content);
    if (expired) return <Redirect to={paths.signIn(lang, location.pathname + location.search)} />;
    return page(section, <RegistrationWall kind={wall} />);
  };

  if (path === `/${lang}`) {
    if (catalog.loading) return page('feed', <Loading label="…" />);
    return <Redirect to={paths.feed(lang, catalog.defaultCity?.slug ?? 'almaty')} />;
  }

  let m: Record<string, string> | null;
  if ((m = matchPath('/:lang/e/:eventId', path))) return page('feed', <EventPage eventId={m.eventId} />);
  if ((m = matchPath('/:lang/i/:token', path))) return page('feed', <PrivateLinkPage token={m.token} />);
  if (matchPath('/:lang/sign-in', path)) return page(null, <SignInPage />);
  if (matchPath('/:lang/my-events', path)) return signedInOnly('myEvents', 'myEvents', <MyEventsPage />);
  if (matchPath('/:lang/notifications', path)) return signedInOnly('notifications', 'notifications', <NotificationsPage />);
  if (matchPath('/:lang/me', path)) return signedInOnly('profile', 'profile', <ProfilePage />);
  if ((m = matchPath('/:lang/u/:userId', path))) {
    // Profile links: guests get the registration wall with no profile data (A12, R11).
    return page('profile', signedIn ? <OtherProfile /> : <RegistrationWall kind="profile" />);
  }
  if ((m = matchPath('/:lang/legal/:type', path))) return page(null, <LegalPage type={m.type} />);
  if ((m = matchPath('/:lang/:city/:category?/:district?', path))) {
    return page('feed', <FeedPage citySlug={m.city} categorySlug={m.category} districtSlug={m.district} />);
  }
  return page(null, <NotFoundState />);
}

/** Other users' profiles are app-only on the web (BRQ-12 §3). */
function OtherProfile() {
  const { t, lang } = useI18n();
  const openHandoff = useHandoff();
  useDocumentMeta({ title: `${t.nav.profile} — Kezin`, noindex: true, lang });
  return (
    <StateView title={t.handoff.title} text={t.handoff.text}>
      <button type="button" className="btn btn--primary btn--block" onClick={() => openHandoff({ kind: 'other' })}>
        {t.event.openInApp}
      </button>
      <ButtonLink variant="text" to={paths.me(lang)}>
        {t.profile.title}
      </ButtonLink>
    </StateView>
  );
}
