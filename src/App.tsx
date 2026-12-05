// Routes of the website (BRQ-12 4.3, URL patterns confirmed 2026-11-18).
import { useEffect } from 'react';
import { setApiLanguage } from './api/client';
import type { Lang } from './api/types';
import { AuthProvider } from './auth/AuthContext';
import { SnackbarProvider } from './components/Feedback';
import { HandoffProvider } from './components/Handoff';
import { Layout } from './components/Layout';
import { DEFAULT_LANG, I18nProvider, detectLang, isLang } from './i18n';
import { AppConfigProvider } from './lib/appConfig';
import { config } from './lib/config';
import { Redirect, matchPath, useLocation } from './lib/router';
import { AboutPage } from './pages/AboutPage';
import { ComplaintPage } from './pages/ComplaintPage';
import { EventPage } from './pages/EventPage';
import { FeedPage } from './pages/FeedPage';
import { LegalPage } from './pages/LegalPage';
import { MyEventsPage } from './pages/MyEventsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { PrivateLinkPage } from './pages/PrivateLinkPage';
import { ProfilePage, UserProfileLinkPage } from './pages/ProfilePage';
import { SignInPage } from './pages/SignInPage';

export function App() {
  const { pathname, search } = useLocation();
  const segments = pathname.split('/').filter(Boolean);
  const first = segments[0];
  const qs = search.toString() ? `?${search.toString()}` : '';

  // No language prefix → HTTP 302 to the language from the cookie / Accept-Language, default ru (S4 step 2).
  // Short links shared from the app (https://kezin.kz/e/{id}, /i/{token}, /u/{id}) get the prefix too.
  if (!first) return <Redirect to={`/${detectLang()}/${config.defaultCity}`} />;
  if (['e', 'i', 'u'].includes(first)) return <Redirect to={`/${detectLang()}${pathname}${qs}`} />;

  const lang = isLang(first) ? first : DEFAULT_LANG;
  setApiLanguage(lang);
  return (
    <I18nProvider lang={lang}>
      <LangSync lang={lang} />
      <AppConfigProvider>
        <AuthProvider>
          <SnackbarProvider>
            <HandoffProvider>
              <Layout>{isLang(first) ? <LangRoutes pathname={pathname} /> : <NotFoundPage /> /* A8 */}</Layout>
            </HandoffProvider>
          </SnackbarProvider>
        </AuthProvider>
      </AppConfigProvider>
    </I18nProvider>
  );
}

function LangSync({ lang }: { lang: Lang }) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return null;
}

function LangRoutes({ pathname }: { pathname: string }) {
  let m: Record<string, string> | null;

  if ((m = matchPath('/:lang', pathname))) return <Redirect to={`/${m.lang}/${config.defaultCity}`} />;
  if ((m = matchPath('/:lang/e/:eventId', pathname))) return <EventPage eventId={m.eventId} />;
  if ((m = matchPath('/:lang/i/:token', pathname))) return <PrivateLinkPage token={m.token} />;
  if ((m = matchPath('/:lang/u/:userId', pathname))) return <UserProfileLinkPage userId={m.userId} />;
  if (matchPath('/:lang/sign-in', pathname)) return <SignInPage />;
  if (matchPath('/:lang/my-events', pathname)) return <MyEventsPage />;
  if (matchPath('/:lang/notifications', pathname)) return <NotificationsPage />;
  if (matchPath('/:lang/me', pathname)) return <ProfilePage />;
  if (matchPath('/:lang/complaint', pathname)) return <ComplaintPage />;
  if (matchPath('/:lang/about', pathname)) return <AboutPage />;
  if (matchPath('/:lang/legal', pathname)) return <LegalPage />;
  if ((m = matchPath('/:lang/legal/:documentId', pathname))) return <LegalPage documentId={m.documentId} />;
  if ((m = matchPath('/:lang/:city', pathname))) return <FeedPage citySlug={m.city} />;
  if ((m = matchPath('/:lang/:city/:category', pathname))) return <FeedPage citySlug={m.city} categorySlug={m.category} />;
  if ((m = matchPath('/:lang/:city/:category/:district', pathname)))
    return <FeedPage citySlug={m.city} categorySlug={m.category} districtSlug={m.district} />;
  return <NotFoundPage />;
}
