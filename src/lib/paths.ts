import type { Lang } from '../i18n';

/** URL patterns of BRQ-12 §4.3 (CONFIRMED 2026-11-18). */
export const paths = {
  feed: (lang: Lang, city: string) => `/${lang}/${city}`,
  category: (lang: Lang, city: string, category: string, district?: string) =>
    `/${lang}/${city}/${category}${district ? `/${district}` : ''}`,
  event: (lang: Lang, eventId: string) => `/${lang}/e/${eventId}`,
  privateLink: (lang: Lang, token: string) => `/${lang}/i/${token}`,
  myEvents: (lang: Lang) => `/${lang}/my-events`,
  notifications: (lang: Lang) => `/${lang}/notifications`,
  me: (lang: Lang) => `/${lang}/me`,
  signIn: (lang: Lang, next?: string, extra?: Record<string, string>) => {
    const params = new URLSearchParams();
    if (next) params.set('next', next);
    if (extra) Object.entries(extra).forEach(([k, v]) => params.set(k, v));
    const q = params.toString();
    return `/${lang}/sign-in${q ? `?${q}` : ''}`;
  },
};

/** Replaces the language prefix of a path (for the language switcher, S4 step 3). */
export function switchLangPath(pathname: string, search: string, lang: Lang): string {
  const parts = pathname.split('/');
  if (parts.length > 1) parts[1] = lang;
  return parts.join('/') + search;
}

/** Only same-site relative paths are accepted as a `next` target. */
export function safeNext(next: string | null, fallback: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return fallback;
  return next;
}
