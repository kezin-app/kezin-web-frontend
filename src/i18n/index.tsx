import { createContext, useContext, useMemo, type ReactNode } from 'react';
import ru, { type Dict } from './ru';
import kk from './kk';
import en from './en';

export const LANGS = ['kk', 'ru', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'ru';
export const TIME_ZONE = 'Asia/Almaty';

const DICTS: Record<Lang, Dict> = { ru, kk, en };
const LOCALES: Record<Lang, string> = { ru: 'ru-RU', kk: 'kk-KZ', en: 'en-GB' };
const LANG_STORAGE_KEY = 'kezin.lang';

export function isLang(value: string | undefined): value is Lang {
  return !!value && (LANGS as readonly string[]).includes(value);
}

/** Language for a URL without a prefix: saved choice, then browser languages, then ru (BRQ-12 S4). */
export function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY) ?? undefined;
    if (isLang(saved)) return saved;
  } catch {
    /* storage may be unavailable */
  }
  const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const candidate of candidates) {
    const base = (candidate || '').toLowerCase().split('-')[0];
    if (isLang(base)) return base;
  }
  return DEFAULT_LANG;
}

export function rememberLang(lang: Lang) {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    /* ignore */
  }
}

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return parts.find((p) => p.type === type)?.value ?? '';
}

function capitalize(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

const KK_MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
const KK_WEEKDAYS = ['жексенбі', 'дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі'];
const KK_WEEKDAYS_SHORT = ['жс', 'дс', 'сс', 'ср', 'бс', 'жм', 'сб'];

export function createFormatters(lang: Lang) {
  const locale = LOCALES[lang];
  const tz = { timeZone: TIME_ZONE };
  const time = new Intl.DateTimeFormat(locale, { ...tz, hour: '2-digit', minute: '2-digit', hour12: false });
  const dayMonth = new Intl.DateTimeFormat(locale, { ...tz, day: 'numeric', month: 'long' });
  const weekdayLong = new Intl.DateTimeFormat(locale, { ...tz, weekday: 'long' });
  const weekdayShort = new Intl.DateTimeFormat(locale, { ...tz, weekday: 'short' });
  const monthShort = new Intl.DateTimeFormat(locale, { ...tz, month: 'short' });
  const dayNum = new Intl.DateTimeFormat(locale, { ...tz, day: 'numeric' });
  const ymd = new Intl.DateTimeFormat('en-CA', { ...tz, year: 'numeric', month: '2-digit', day: '2-digit' });
  const number = new Intl.NumberFormat(locale);
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'KZT', maximumFractionDigits: 0 });

  const clean = (s: string) => s.replace(/\.$/, '');

  // Chrome ships no Kazakh month and weekday names in Intl ("M12", "wed"), so kk uses its own.
  const kk = lang === 'kk';
  const almatyParts = (d: Date) => {
    const [y, m, day] = ymd.format(d).split('-').map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, day)).getUTCDay(); // 0 = Sunday
    return { month: m - 1, day, weekday };
  };
  const kkDayMonth = (d: Date) => {
    const p = almatyParts(d);
    return `${p.day} ${KK_MONTHS[p.month]}`;
  };
  const dayMonthOf = (d: Date) => (kk ? kkDayMonth(d) : dayMonth.format(d));
  const weekdayLongOf = (d: Date) => (kk ? KK_WEEKDAYS[almatyParts(d).weekday] : weekdayLong.format(d));
  const shortWeekday = (d: Date) => (kk ? KK_WEEKDAYS_SHORT[almatyParts(d).weekday] : clean(weekdayShort.format(d)).toLowerCase());
  const shortMonth = (d: Date) => {
    if (kk) return KK_MONTHS[almatyParts(d).month].slice(0, 3);
    const m = clean(monthShort.format(d)).toLowerCase();
    return lang === 'en' ? m : m.slice(0, 3);
  };

  return {
    /** Calendar day in Asia/Almaty as YYYY-MM-DD (used to group "today / earlier"). */
    dayKey: (iso: string | Date) => ymd.format(new Date(iso)),
    time: (iso: string) => time.format(new Date(iso)),
    /** "Суббота, 21 ноября · 08:00–14:00" */
    eventWhen: (startIso: string, endIso?: string | null) => {
      const s = new Date(startIso);
      const head = `${capitalize(weekdayLongOf(s))}, ${dayMonthOf(s)}`;
      const range = endIso ? `${time.format(s)}–${time.format(new Date(endIso))}` : time.format(s);
      return `${head} · ${range}`;
    },
    /** "вт, 17 ноября · 19:00" */
    cardWhen: (startIso: string) => {
      const s = new Date(startIso);
      return `${shortWeekday(s)}, ${dayMonthOf(s)} · ${time.format(s)}`;
    },
    /** "сб, 21 ноября, 08:00" */
    shortWhen: (startIso: string) => {
      const s = new Date(startIso);
      return `${shortWeekday(s)}, ${dayMonthOf(s)}, ${time.format(s)}`;
    },
    /** Parts for the ticket stub: 17 · ноя · вт */
    stub: (startIso: string) => {
      const s = new Date(startIso);
      return { day: dayNum.format(s), month: shortMonth(s), weekday: shortWeekday(s) };
    },
    /** Date only for a private link preview (start_date is already an Almaty date). */
    dateOnly: (date: string) => {
      const [y, m, d] = date.split('-').map(Number);
      const asUtcNoon = new Date(Date.UTC(y, m - 1, d, 12));
      if (kk) return `${capitalize(KK_WEEKDAYS[asUtcNoon.getUTCDay()])}, ${d} ${KK_MONTHS[m - 1]}`;
      const f = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
      return capitalize(f.format(asUtcNoon));
    },
    number: (n: number) => number.format(n),
    money: (n: number) => money.format(n),
    parts: part,
  };
}

export type Formatters = ReturnType<typeof createFormatters>;

type I18nValue = { lang: Lang; t: Dict; fmt: Formatters };

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const value = useMemo(() => ({ lang, t: DICTS[lang], fmt: createFormatters(lang) }), [lang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used inside I18nProvider');
  return value;
}

export function getDict(lang: Lang): Dict {
  return DICTS[lang];
}
