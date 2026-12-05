import { createContext, useContext, useMemo, type ReactNode } from 'react';
import en, { type Dict, type PluralKey, type TextKey } from './en';
import ru from './ru';
import kk from './kk';
import type { Lang } from '../api/types';
import { config } from '../lib/config';
import { getRenderState, isServer } from '../lib/ssr';

export const LANGS: Lang[] = ['kk', 'ru', 'en'];
export const DEFAULT_LANG: Lang = 'ru';
const DICTS: Record<Lang, Dict> = { en, ru, kk };
const LOCALES: Record<Lang, string> = { ru: 'ru-RU', kk: 'kk-KZ', en: 'en-GB' };

export function isLang(value: string | undefined): value is Lang {
  return value === 'ru' || value === 'kk' || value === 'en';
}

/** Language for a URL without a prefix: saved choice, then the browser languages, then ru (BRQ-12 S4). */
export function detectLang(): Lang {
  if (isServer) {
    const l = getRenderState().preferredLang;
    return isLang(l) ? l : DEFAULT_LANG;
  }
  try {
    const saved = localStorage.getItem('kezin.lang') ?? undefined;
    if (isLang(saved)) return saved;
  } catch {
    /* ignore */
  }
  for (const l of navigator.languages ?? [navigator.language]) {
    const short = l.slice(0, 2).toLowerCase();
    if (isLang(short)) return short;
  }
  return DEFAULT_LANG;
}

/** The language choice is kept in a functional cookie (BRQ-12 R9) so the server can redirect by it. */
export function rememberLang(lang: Lang): void {
  try {
    document.cookie = `kezin_lang=${lang}; path=/; max-age=31536000; SameSite=Lax`;
    localStorage.setItem('kezin.lang', lang);
  } catch {
    /* ignore */
  }
}

const KK_MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
const KK_WEEKDAYS = ['жс', 'дс', 'сс', 'ср', 'бс', 'жм', 'сб']; // Sunday first, like Date.getDay()
const KK_WEEKDAYS_LONG = ['жексенбі', 'дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі'];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const KK_MONTHS_SHORT = ['қаң', 'ақп', 'нау', 'сәу', 'мам', 'мау', 'шіл', 'там', 'қыр', 'қаз', 'қар', 'жел'];

/** Day, month (0–11) and weekday (0 = Sunday) of a moment in Asia/Almaty. */
function almatyParts(d: Date): { day: number; month: number; weekday: number } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: config.timeZone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(d);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const local = new Date(Date.UTC(get('year'), get('month') - 1, get('day')));
  return { day: get('day'), month: get('month') - 1, weekday: local.getUTCDay() };
}

function fill(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

export interface I18n {
  lang: Lang;
  locale: string;
  t: (key: TextKey, vars?: Record<string, string | number>) => string;
  tp: (key: PluralKey, count: number, vars?: Record<string, string | number>) => string;
  /** "Sat, 6 December" */
  date: (iso: string) => string;
  /** "08:00" */
  time: (iso: string) => string;
  /** "6 Dec, 08:00" */
  dateTime: (iso: string) => string;
  number: (n: number) => string;
  /** "вт, 17 ноября" — event card date (Figma Product/Shared/EventCard). */
  cardDate: (iso: string) => string;
  /** "Суббота, 21 ноября" — event page date. */
  longDate: (iso: string) => string;
  /** "8 мин", "3 ч", or a date for older items (notifications). */
  ago: (iso: string) => string;
  /** "7 декабря" — day and month, no weekday (event card). */
  dayMonth: (iso: string) => string;
  /** Parts of the event card stub: day «7», month «дек», weekday «сб». */
  stub: (iso: string) => { day: string; month: string; weekday: string };
  /** Path inside the current language: path('/e/1') → '/ru/e/1' */
  path: (rest: string) => string;
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const value = useMemo<I18n>(() => {
    const dict = DICTS[lang];
    const locale = LOCALES[lang];
    const plural = new Intl.PluralRules(locale);
    const tz = { timeZone: config.timeZone };
    const timeFmt = new Intl.DateTimeFormat('en-GB', { ...tz, hour: '2-digit', minute: '2-digit', hour12: false });
    const numFmt = new Intl.NumberFormat(locale);
    // Some browsers ship without Kazakh date names, so Kazakh dates are built by hand.
    const dateFmt =
      lang === 'kk'
        ? { format: (d: Date) => { const p = almatyParts(d); return `${p.day} ${KK_MONTHS[p.month]}, ${KK_WEEKDAYS[p.weekday]}`; } }
        : new Intl.DateTimeFormat(locale, { ...tz, weekday: 'short', day: 'numeric', month: 'long' });
    const dateTimeFmt =
      lang === 'kk'
        ? { format: (d: Date) => { const p = almatyParts(d); return `${p.day} ${KK_MONTHS[p.month]}, ${timeFmt.format(d)}`; } }
        : new Intl.DateTimeFormat(locale, { ...tz, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
    const dayMonthFmt = new Intl.DateTimeFormat(locale, { ...tz, day: 'numeric', month: 'long' });
    const monthShort = new Intl.DateTimeFormat(locale, { ...tz, month: 'short' });
    const weekdayShort = new Intl.DateTimeFormat(locale, { ...tz, weekday: 'short' });
    const weekdayLong = new Intl.DateTimeFormat(locale, { ...tz, weekday: 'long' });
    const dm = (d: Date) => {
      if (lang === 'kk') {
        const p = almatyParts(d);
        return `${p.day} ${KK_MONTHS[p.month]}`;
      }
      return dayMonthFmt.format(d);
    };
    return {
      lang,
      locale,
      cardDate: (iso) => {
        const d = new Date(iso);
        const wd = lang === 'kk' ? KK_WEEKDAYS[almatyParts(d).weekday] : weekdayShort.format(d).replace(/\.$/, '');
        return `${wd}, ${dm(d)}`;
      },
      longDate: (iso) => {
        const d = new Date(iso);
        const wd = lang === 'kk' ? KK_WEEKDAYS_LONG[almatyParts(d).weekday] : weekdayLong.format(d);
        return `${cap(wd)}, ${dm(d)}`;
      },
      ago: (iso) => {
        const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
        if (mins < 60) return fill(dict.minutesAgo, { n: mins });
        if (mins < 24 * 60) return fill(dict.hoursAgo, { n: Math.round(mins / 60) });
        return dm(new Date(iso));
      },
      dayMonth: (iso) => {
        if (lang === 'kk') {
          const p = almatyParts(new Date(iso));
          return `${p.day} ${KK_MONTHS[p.month]}`;
        }
        return dayMonthFmt.format(new Date(iso));
      },
      stub: (iso) => {
        const d = new Date(iso);
        const p = almatyParts(d);
        if (lang === 'kk') return { day: String(p.day), month: KK_MONTHS_SHORT[p.month], weekday: KK_WEEKDAYS[p.weekday] };
        return { day: String(p.day), month: monthShort.format(d).replace(/\.$/, ''), weekday: weekdayShort.format(d).replace(/\.$/, '') };
      },
      t: (key, vars) => fill(dict[key], vars),
      tp: (key, count, vars) => {
        const forms = dict[key];
        const cat = plural.select(count) as 'one' | 'few' | 'many' | 'other';
        return fill(forms[cat] ?? forms.other, { count: numFmt.format(count), ...vars });
      },
      date: (iso) => dateFmt.format(new Date(iso)),
      time: (iso) => timeFmt.format(new Date(iso)),
      dateTime: (iso) => dateTimeFmt.format(new Date(iso)),
      number: (n) => numFmt.format(n),
      path: (rest) => `/${lang}${rest.startsWith('/') ? rest : `/${rest}`}`,
    };
  }, [lang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
