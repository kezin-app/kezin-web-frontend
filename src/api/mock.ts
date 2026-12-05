// Demo backend. Used when VITE_USE_MOCKS=true (the default) so the site works
// before kezin-back is running. Answers have the same shape as the real API.
//
// Demo sign-in: any phone number, code 123456. A number ending in 0000 has no account yet,
// so it goes through web registration.
// Demo private links: /ru/i/demo-private (valid), /ru/i/demo-revoked (no longer valid).
import type {
  Category,
  City,
  District,
  EventCard,
  EventFull,
  Lang,
  NotificationItem,
  OrganizerSummary,
  PlanItem,
} from './types';

type Json = unknown;
interface MockResponse {
  status: number;
  json: Json;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---- catalogs ------------------------------------------------------------

const CITY: City = { id: 'c-almaty', slug: 'almaty', name: 'Алматы', is_default: true, center: { lat: 43.2389, lng: 76.8897 } };
const CITY_NAMES: Record<Lang, string> = { ru: 'Алматы', kk: 'Алматы', en: 'Almaty' };

const CATEGORY_NAMES: Record<string, Record<Lang, string>> = {
  hiking: { ru: 'Походы', kk: 'Жорықтар', en: 'Hiking' },
  volleyball: { ru: 'Волейбол', kk: 'Волейбол', en: 'Volleyball' },
  'board-games': { ru: 'Настольные игры', kk: 'Үстел ойындары', en: 'Board games' },
  running: { ru: 'Бег', kk: 'Жүгіру', en: 'Running' },
  languages: { ru: 'Языковой обмен', kk: 'Тіл алмасу', en: 'Language exchange' },
  cycling: { ru: 'Велосипед', kk: 'Велосипед', en: 'Cycling' },
};
const DISTRICT_NAMES: Record<string, Record<Lang, string>> = {
  bostandyk: { ru: 'Бостандыкский', kk: 'Бостандық', en: 'Bostandyk' },
  medeu: { ru: 'Медеуский', kk: 'Медеу', en: 'Medeu' },
  almaly: { ru: 'Алмалинский', kk: 'Алмалы', en: 'Almaly' },
  auezov: { ru: 'Ауэзовский', kk: 'Әуезов', en: 'Auezov' },
};

const categories = (lang: Lang): Category[] =>
  Object.entries(CATEGORY_NAMES).map(([slug, n], i) => ({ id: `cat-${slug}`, slug, name: n[lang], position: i }));
const districts = (lang: Lang): District[] =>
  Object.entries(DISTRICT_NAMES).map(([slug, n]) => ({ id: `d-${slug}`, city_id: CITY.id, slug, name: n[lang], center: CITY.center }));

// ---- people --------------------------------------------------------------

const organizer = (id: string, name: string, created: number, attended: number, rate: number | null, cancels: number): OrganizerSummary => ({
  person: { user_id: id, display_name: name, avatar: null, is_deleted: false },
  is_commercial: false,
  events_created: created,
  events_attended: attended,
  attendance_rate_percent: rate,
  cancellations_90d: cancels,
  force_majeure_cancellations_90d: 0,
});
const ORG_AIGERIM = organizer('u-aigerim', 'Айгерим', 14, 22, 96, 0);
const ORG_DANIYAR = organizer('u-daniyar', 'Данияр', 6, 9, 88, 1);
const ORG_MARIA = organizer('u-maria', 'Мария', 3, 5, null, 0);
const ORG_DELETED: OrganizerSummary = { ...organizer('u-deleted', '', 0, 0, null, 0), person:{ user_id: 'u-deleted', display_name: '', avatar: null, is_deleted: true } };

// ---- events --------------------------------------------------------------

function at(daysFromNow: number, hour: number, minute = 0): string {
  // Times are in Asia/Almaty (UTC+5).
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromNow);
  d.setUTCHours(hour - 5, minute, 0, 0);
  return d.toISOString();
}

interface Seed {
  id: string;
  title: string;
  description: string;
  cat: string;
  district: string;
  day: number;
  hour: number;
  hours: number;
  address: string;
  lat: number;
  lng: number;
  meeting?: { text: string; lat: number; lng: number; note: string };
  capacity: number;
  joined: number;
  org: OrganizerSummary;
  type?: 'public' | 'private';
  state?: 'published' | 'completed' | 'cancelled' | 'hidden';
  policy?: 'open' | 'approval';
  restriction?: { label: string; text: string; age_min: number | null; gender: 'female' | 'male' | null };
  cost?: { amount_kzt: number; covers: string };
  skill?: 'any' | 'beginner' | 'intermediate' | 'advanced';
  equipment?: string;
}

const SEEDS: Seed[] = [
  {
    id: 'e-kok-zhailau', title: 'Поход на Кок-Жайляу', cat: 'hiking', district: 'medeu', day: 1, hour: 8, hours: 6,
    description: 'Спокойный поход на плато Кок-Жайляу. Темп средний, будут остановки на отдых и фото. Возьмите воду, перекус и удобную обувь.',
    address: 'Остановка «Просвещенец», ул. Горная', lat: 43.1554, lng: 76.9563,
    meeting: { text: 'Парковка у тропы на Кок-Жайляу', lat: 43.1531, lng: 76.9625, note: 'Ждём 10 минут, потом выходим' },
    capacity: 12, joined: 7, org: ORG_AIGERIM, skill: 'intermediate', equipment: 'Треккинговая обувь, 1,5 л воды',
  },
  {
    id: 'e-volley-bostandyk', title: 'Пляжный волейбол для начинающих', cat: 'volleyball', district: 'bostandyk', day: 2, hour: 19, hours: 2,
    description: 'Играем в своё удовольствие, учим подачу и приём. Мяч есть. Площадка платная, делим поровну.',
    address: 'Площадка в парке Первого Президента', lat: 43.1882, lng: 76.8862,
    capacity: 10, joined: 10, org: ORG_DANIYAR, skill: 'beginner', cost: { amount_kzt: 1500, covers: 'Аренда площадки' },
  },
  {
    id: 'e-volley-2', title: 'Волейбол вечером', cat: 'volleyball', district: 'bostandyk', day: 4, hour: 20, hours: 2,
    description: 'Смешанные команды, средний уровень.',
    address: 'Спортзал, ул. Тимирязева 42', lat: 43.2226, lng: 76.9065, capacity: 14, joined: 6, org: ORG_DANIYAR, skill: 'intermediate',
  },
  {
    id: 'e-boardgames', title: 'Вечер настольных игр', cat: 'board-games', district: 'almaly', day: 0, hour: 19, hours: 3,
    description: 'Играем в «Каркассон», «Кодовые имена» и «Диксит». Новичкам объясним правила.',
    address: 'Антикафе, ул. Панфилова 98', lat: 43.2567, lng: 76.9446, capacity: 8, joined: 3, org: ORG_MARIA, policy: 'approval',
  },
  {
    id: 'e-running', title: 'Утренняя пробежка 5 км', cat: 'running', district: 'medeu', day: 3, hour: 7, hours: 1,
    description: 'Лёгкий темп, бежим вдоль Есентая. Подходит для начинающих.',
    address: 'Вход в парк у «Есентай Молл»', lat: 43.2183, lng: 76.9276, capacity: 20, joined: 4, org: ORG_AIGERIM, skill: 'any',
  },
  {
    id: 'e-languages', title: 'Разговорный клуб: казахский язык', cat: 'languages', district: 'almaly', day: 5, hour: 18, hours: 2,
    description: 'Практикуем казахский в неформальной обстановке. Уровень от A2.',
    address: 'Кофейня, пр. Абылай хана 60', lat: 43.2552, lng: 76.9452, capacity: 10, joined: 5, org: ORG_DELETED,
    restriction: { label: 'Только женщины', text: 'Комфорт и доверие в группе', age_min: null, gender: 'female' },
  },
  {
    id: 'e-cycling-done', title: 'Велопрогулка по городу', cat: 'cycling', district: 'auezov', day: -3, hour: 10, hours: 3,
    description: 'Катаемся по велодорожкам.', address: 'Парк Ататюрка', lat: 43.2286, lng: 76.8512,
    capacity: 15, joined: 11, org: ORG_DANIYAR, state: 'completed',
  },
  {
    id: 'e-hike-cancelled', title: 'Поход к Большому Алматинскому озеру', cat: 'hiking', district: 'bostandyk', day: 6, hour: 7, hours: 8,
    description: 'Отменили из-за погоды.', address: 'Остановка «ГЭС-2»', lat: 43.0507, lng: 76.9853,
    capacity: 10, joined: 4, org: ORG_AIGERIM, state: 'cancelled',
  },
  {
    id: 'e-private-birthday', title: 'День рождения у Мадины', cat: 'board-games', district: 'almaly', day: 7, hour: 18, hours: 4,
    description: 'Закрытая встреча для друзей.', address: 'ул. Жибек Жолы 50, кв. 12', lat: 43.2601, lng: 76.9437,
    capacity: 12, joined: 8, org: ORG_MARIA, type: 'private',
  },
];

function cardOf(s: Seed, lang: Lang, signedIn: boolean): EventCard {
  const start = at(s.day, s.hour);
  const end = at(s.day, s.hour + s.hours);
  const card: EventCard = {
    event_id: s.id,
    type: s.type ?? 'public',
    state: s.state ?? 'published',
    title: s.title,
    start_at: start,
    end_at: end,
    time_group: s.day === 0 ? 'today' : s.day === 1 ? 'tomorrow' : 'later',
    cover: null,
    category: { id: `cat-${s.cat}`, name: CATEGORY_NAMES[s.cat][lang] },
    city: { id: CITY.id, name: CITY_NAMES[lang] },
    district: { id: `d-${s.district}`, name: DISTRICT_NAMES[s.district][lang] },
    location_label: s.address,
    capacity: s.capacity,
    joined_count: s.joined,
    seats_left: Math.max(0, s.capacity - s.joined),
    is_full: s.joined >= s.capacity,
    restriction_label: s.restriction?.label ?? null,
    organizer: s.org,
  };
  if (signedIn) card.viewer = { is_saved: saved.has(s.id), participation_status: memberships.has(s.id) ? 'going' : null, waitlist_position: null };
  return card;
}

function fullOf(s: Seed, lang: Lang, signedIn: boolean): EventFull {
  const c = cardOf(s, lang, signedIn);
  const member = signedIn && memberships.has(s.id);
  const full: EventFull = {
    event_id: s.id,
    audience: !signedIn ? 'guest' : member ? 'member' : 'public',
    type: c.type,
    state: c.state,
    title: s.title,
    description: s.description,
    category: c.category,
    languages: ['ru'],
    start_at: c.start_at,
    end_at: c.end_at,
    location: { address: { text: s.address, point: { lat: s.lat, lng: s.lng } }, city: c.city, district: c.district, place: null },
    meeting_point: s.meeting ? { address: { text: s.meeting.text, point: { lat: s.meeting.lat, lng: s.meeting.lng } }, note: s.meeting.note } : null,
    capacity: s.capacity,
    joined_count: s.joined,
    seats_left: c.seats_left,
    is_full: c.is_full,
    join_policy: s.policy ?? 'open',
    restriction: s.restriction
      ? { age_min: s.restriction.age_min, age_max: null, gender: s.restriction.gender, justification: 'comfort_and_trust_in_group', label: s.restriction.label, justification_text: s.restriction.text }
      : null,
    attributes: { skill_level: s.skill ?? null, equipment: s.equipment ?? null, cost_outside: s.cost ? { ...s.cost, how_paid: null } : null },
    photos: [],
    organizer: s.org,
    cancellation: s.state === 'cancelled' ? { cancelled_at: at(-1, 12), reason_code: 'weather_or_force_majeure', reason_label: { ru: 'Погода или форс-мажор', kk: 'Ауа райы немесе форс-мажор', en: 'Weather or force majeure' }[lang] } : null,
  };
  if (signedIn) {
    full.viewer = {
      is_saved: false,
      participation_status: member ? 'going' : null,
      waitlist_position: waitlisted.get(s.id) ?? null,
      join_availability: member
        ? 'member'
        : waitlisted.has(s.id)
          ? 'unavailable'
          : c.is_full
            ? 'join_waitlist'
            : s.policy === 'approval'
              ? 'request'
              : s.restriction
                ? 'restriction_not_met'
                : 'join',
    };
  }
  return full;
}

// ---- signed-in demo user ------------------------------------------------

const memberships = new Set<string>(['e-kok-zhailau', 'e-cycling-done']);
const saved = new Set<string>();
const waitlisted = new Map<string, number>();

const notifications: NotificationItem[] = [
  n('n1', 'reminder_24h', 'Напоминание', 'Завтра в 08:00 — «Поход на Кок-Жайляу»', 'Поход на Кок-Жайляу', 'event', 'e-kok-zhailau', -0.2, false),
  n('n2', 'chat_message', 'Новое сообщение', 'Айгерим: «Не забудьте воду!»', 'Поход на Кок-Жайляу', 'chat', 'e-kok-zhailau', -0.5, false),
  n('n3', 'event_changed', 'Встреча изменилась', 'Организатор изменил место встречи', 'Поход на Кок-Жайляу', 'event', 'e-kok-zhailau', -1, false),
  n('n4', 'event_cancelled', 'Встреча отменена', 'Причина: погода или форс-мажор', 'Поход к Большому Алматинскому озеру', 'event', 'e-hike-cancelled', -2, true),
];
function n(id: string, type: string, title: string, message: string, eventTitle: string, target: NotificationItem['target']['type'], eventId: string, days: number, read: boolean): NotificationItem {
  return {
    notification_id: id, type, title, message, event_title: eventTitle,
    target: { type: target, event_id: eventId, chat_id: target === 'chat' ? `chat-${eventId}` : null, request_id: null, decision_id: null },
    created_at: new Date(Date.now() + days * 86400000).toISOString(), is_read: read, counts_in_badge: true,
  };
}

function plans(section: 'upcoming' | 'past', lang: Lang): PlanItem[] {
  return SEEDS.filter((s) => memberships.has(s.id) || waitlisted.has(s.id))
    .filter((s) => (section === 'past' ? s.day < 0 : s.day >= 0))
    .map((s) => {
      const c = cardOf(s, lang, true);
      const isWait = waitlisted.has(s.id);
      return {
        event: { event_id: s.id, title: s.title, type: c.type, state: c.state, start_at: c.start_at, end_at: c.end_at },
        cover: null,
        place_name: s.address,
        role: 'participant' as const,
        participation_status: section === 'past' ? ('attended' as const) : isWait ? ('waitlisted' as const) : ('going' as const),
        waitlist_position: waitlisted.get(s.id) ?? null,
        next_action: (s.id === 'e-kok-zhailau' ? 'confirm_attendance' : 'none') as PlanItem['next_action'],
        cancellation_reason: null,
        chat: { chat_id: `chat-${s.id}`, unread_count: s.id === 'e-kok-zhailau' ? 2 : 0, read_only: section === 'past' },
      };
    });
}

// ---- legal documents, config, report categories ---------------------------

const DOC_TITLES: Record<string, Record<Lang, string>> = {
  terms_of_service: { ru: 'Пользовательское соглашение', kk: 'Пайдаланушы келісімі', en: 'Terms of Service' },
  privacy_policy: { ru: 'Политика конфиденциальности', kk: 'Құпиялылық саясаты', en: 'Privacy Policy' },
  personal_data_consent: { ru: 'Согласие на обработку персональных данных', kk: 'Дербес деректерді өңдеуге келісім', en: 'Consent to the processing of personal data' },
  community_rules: { ru: 'Правила сообщества', kk: 'Қауымдастық ережелері', en: 'Community Rules' },
  consent_c5_marketing: { ru: 'Согласие на получение новостей и предложений', kk: 'Жаңалықтар мен ұсыныстар алуға келісім', en: 'Consent to receive news and offers' },
};
const legalItems = (lang: Lang) =>
  Object.keys(DOC_TITLES).map((type) => ({
    document_id: `doc-${type}-${lang}`,
    document_type: type,
    language: lang,
    version: '1.0',
    status: 'effective',
    title: DOC_TITLES[type][lang],
    effective_at: '2026-11-01T00:00:00Z',
    is_authoritative: lang !== 'en',
  }));

const REPORT_CATEGORIES: Record<string, Record<Lang, string>> = {
  r1: { ru: 'Угроза или опасное поведение', kk: 'Қауіп немесе қатерлі мінез-құлық', en: 'Threat or dangerous behavior' },
  r4: { ru: 'Мошенничество или скрытая плата', kk: 'Алаяқтық немесе жасырын төлем', en: 'Fraud or hidden payment' },
  r6: { ru: 'Домогательства или преследование', kk: 'Қудалау немесе аңду', en: 'Harassment or stalking' },
  r9: { ru: 'Встреча не такая, как в описании', kk: 'Кездесу сипаттамадағыдай емес', en: 'The event differs from its description' },
  r11: { ru: 'Спам', kk: 'Спам', en: 'Spam' },
  r16: { ru: 'Другое', kk: 'Басқа', en: 'Other' },
};

let riskAckAccepted = false;
let lastPhone = '';

// ---- router --------------------------------------------------------------

const ok = (json: Json): MockResponse => ({ status: 200, json });
const err = (status: number, code: string, message: string, extra: Record<string, unknown> = {}): MockResponse => ({
  status,
  json: { message, code: status, details: { type: 'snackbar', status_code: status, error_code: code, ...extra } },
});
let wrongAttempts = 0;
const page = <T,>(items: T[], pageNumber = 1, limit = 50) => {
  const start = (pageNumber - 1) * limit;
  const slice = items.slice(start, start + limit);
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / limit));
  return { items: slice, pagination: { page: pageNumber, limit, total_items: total, total_pages: pages, has_next: pageNumber < pages, has_previous: pageNumber > 1 } };
};

const TOKEN = 'demo-access-token';

export async function mockFetch(
  method: string,
  path: string,
  query: Record<string, unknown>,
  body: unknown,
  token: string | null,
  lang: Lang,
): Promise<MockResponse> {
  await delay(250);
  const signedIn = token === TOKEN;
  const requireAuth = () => (signedIn ? null : err(401, 'UNAUTHORIZED', 'Sign in required'));
  const b = (body ?? {}) as Record<string, string>;
  let m: RegExpMatchArray | null;

  // catalogs
  if (method === 'GET' && path === '/v1/catalogs/cities') return ok(page([{ ...CITY, name: CITY_NAMES[lang] }]));
  if (method === 'GET' && path === '/v1/catalogs/categories') return ok(page(categories(lang)));
  if (method === 'GET' && (m = path.match(/^\/v1\/catalogs\/cities\/([^/]+)\/districts$/))) {
    return m[1] === CITY.id ? ok(page(districts(lang))) : err(404, 'NOT_FOUND', 'City not found');
  }

  // feed: only Published Public Events (BRQ-12 R2, R6)
  if (method === 'GET' && path === '/v1/feed') {
    const cats = (query.category_ids as string[] | undefined) ?? [];
    const district = query.district_id as string | undefined;
    const personalized = query.mode === 'personalized' && signedIn;
    let items = SEEDS.filter((s) => (s.type ?? 'public') === 'public' && (s.state ?? 'published') === 'published' && s.day >= 0)
      .filter((s) => !cats.length || cats.includes(`cat-${s.cat}`))
      .filter((s) => !district || district === `d-${s.district}`)
      .map((s) => cardOf(s, lang, signedIn))
      .sort((a, b2) => a.start_at.localeCompare(b2.start_at));
    if (personalized) {
      // demo "interests": hiking ranks first, as in the app (BRQ-03 R4)
      items = [...items.filter((e) => e.category.id === 'cat-hiking'), ...items.filter((e) => e.category.id !== 'cat-hiking')];
    }
    return ok(page(items, Number(query.page_number ?? 1), Number(query.limit ?? 50)));
  }

  // event page
  if ((m = path.match(/^\/v1\/events\/([^/]+)$/)) && method === 'GET') {
    const s = SEEDS.find((x) => x.id === m![1]);
    if (!s || s.state === 'hidden') return err(404, 'EVENT_NOT_FOUND', 'Event not found');
    if ((s.type ?? 'public') === 'private') {
      // A3: a private event through the public route is 404 for everyone who is not a member.
      if (!signedIn || !memberships.has(s.id)) return err(404, 'EVENT_NOT_FOUND', 'Event not found');
    }
    return ok(fullOf(s, lang, signedIn));
  }

  // save / unsave
  if ((m = path.match(/^\/v1\/events\/([^/]+)\/saved$/)) && (method === 'PUT' || method === 'DELETE')) {
    const denied = requireAuth();
    if (denied) return denied;
    if (method === 'PUT') saved.add(m[1]);
    else saved.delete(m[1]);
    return { status: 204, json: null };
  }

  // join / waitlist
  if ((m = path.match(/^\/v1\/events\/([^/]+)\/participation\/(join|waitlist)$/)) && method === 'POST') {
    const denied = requireAuth();
    if (denied) return denied;
    const s = SEEDS.find((x) => x.id === m![1]);
    if (!s) return err(404, 'EVENT_NOT_FOUND', 'Event not found');
    if (m[2] === 'waitlist') {
      waitlisted.set(s.id, 1);
      return ok({ event_id: s.id, relation: 'waitlisted', status: null, join_mode: 'instant', waitlist: { position: 1 } });
    }
    if (s.joined >= s.capacity) return err(409, 'EVENT_FULL', 'The event is full');
    if (s.policy === 'approval') return ok({ event_id: s.id, relation: 'pending', status: 'pending', join_mode: 'request', waitlist: null });
    memberships.add(s.id);
    s.joined += 1;
    return ok({ event_id: s.id, relation: 'going', status: 'going', join_mode: 'instant', waitlist: null });
  }

  // private links (BRQ-12 S3)
  if (path === '/v1/private-links/preview' && method === 'POST') {
    if (b.token === 'demo-private') {
      const s = SEEDS.find((x) => x.id === 'e-private-birthday')!;
      return ok({ state: 'active', title: s.title, start_date: at(s.day, s.hour).slice(0, 10), start_at: at(s.day, s.hour), organizer_display_name: s.org.person.display_name, is_private: true });
    }
    return err(410, 'PRIVATE_LINK_INVALID', 'Invitation no longer valid');
  }
  if (path === '/v1/private-links/redeem' && method === 'POST') {
    const denied = requireAuth();
    if (denied) return denied;
    if (b.token !== 'demo-private') return err(410, 'PRIVATE_LINK_INVALID', 'Invitation no longer valid');
    const s = SEEDS.find((x) => x.id === 'e-private-birthday')!;
    const already = memberships.has(s.id);
    memberships.add(s.id);
    return ok({ state: 'accepted', already_member: already, event: { event_id: s.id, title: s.title, type: 'private', state: 'published', start_at: at(s.day, s.hour), end_at: at(s.day, s.hour + s.hours) } });
  }

  // auth
  if (path === '/v1/auth/sms-code' && method === 'POST') {
    if (!/^\+?\d{11}$/.test((b.phone ?? '').replace(/[^\d+]/g, ''))) return err(422, 'PHONE_INVALID', 'Invalid phone');
    lastPhone = b.phone ?? '';
    wrongAttempts = 0;
    // Demo of the limit dialog (BRQ-01 A11): a number ending in 9999 is over the limit.
    if (lastPhone.replace(/\D/g, '').endsWith('9999')) {
      return err(429, 'OTP_LIMIT_EXCEEDED', 'Too many codes', { retry_at: new Date(Date.now() + 3600000).toISOString() });
    }
    return { status: 202, json: { otp_request_id: 'otp-demo', code_length: 6, expires_at: new Date(Date.now() + 300000).toISOString(), resend_available_at: new Date(Date.now() + 60000).toISOString() } };
  }
  if (path === '/v1/auth/sms-code/verify' && method === 'POST') {
    if (b.code !== '123456') {
      // BRQ-01 R8: 3 wrong attempts per code, then the code is invalidated.
      wrongAttempts += 1;
      return err(400, wrongAttempts >= 3 ? 'OTP_INVALIDATED' : 'OTP_INVALID', 'Wrong code', { attempts_left: Math.max(0, 3 - wrongAttempts) });
    }
    wrongAttempts = 0;
    if (lastPhone.endsWith('0000')) {
      return ok({ outcome: 'registration_required', registration_token: 'demo-registration', registration_expires_at: new Date(Date.now() + 1800000).toISOString(), identity_kind: 'phone' });
    }
    const far = new Date(Date.now() + 30 * 86400000).toISOString();
    return ok({ outcome: 'signed_in', user_id: 'u-me', consent_required: false, session_scope: 'full', tokens: { access_token: TOKEN, refresh_token: 'demo-refresh', token_type: 'bearer', access_expires_at: far, refresh_expires_at: far } });
  }
  if (path === '/v1/auth/refresh' && method === 'POST') return err(401, 'REFRESH_INVALID', 'Session expired');
  if (path === '/v1/auth/sign-out' && method === 'POST') return ok({ message: 'ok' });

  // app config (version gate, map, limits, maintenance)
  if (path === '/v1/app-config' && method === 'GET') {
    // Planned maintenance starting in ~20 hours: the banner shows from 24 h before the start.
    const start = new Date(Date.now() + 20 * 3600000);
    start.setUTCMinutes(0, 0, 0);
    return ok({
      version_gate: { platform: 'web', latest_version: '0.1.0', minimum_version: '0.1.0', update: 'none', store_url: null },
      map: {
        tile_url_template: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution_text: '© OpenStreetMap contributors',
        attribution_url: 'https://www.openstreetmap.org/copyright',
        min_zoom: 10,
        max_zoom: 18,
        default_center: CITY.center,
      },
      limits: { minimum_age_years: 18, display_name_min_length: 2, display_name_max_length: 40, report_description_min_length: 20, report_description_max_length: 1000 },
      // BRQ-01 S9 step 5
      maintenance: { starts_at: start.toISOString(), ends_at: new Date(start.getTime() + 2 * 3600000).toISOString(), is_active: false },
      fetched_at: new Date().toISOString(),
    });
  }

  // legal documents
  if (path === '/v1/legal-documents' && method === 'GET') return ok(page(legalItems((query.language as Lang) ?? lang)));
  if ((m = path.match(/^\/v1\/legal-documents\/doc-([a-z0-9_]+)-(ru|kk|en)$/)) && method === 'GET') {
    const [, type, l] = m;
    const item = legalItems(l as Lang).find((d) => d.document_type === type);
    if (!item) return err(404, 'NOT_FOUND', 'Document not found');
    return ok({
      ...item,
      summary: { ru: 'Кратко: Kezin — бесплатная площадка для офлайн-встреч 18+. Вы отвечаете за свои действия, организатор — за свою встречу.', kk: 'Қысқаша: Kezin — 18+ офлайн кездесулерге арналған тегін алаң. Сіз өз әрекеттеріңізге, ұйымдастырушы өз кездесуіне жауап береді.', en: 'In short: Kezin is a free platform for 18+ offline meetups. You are responsible for your actions, the organizer for their event.' }[l as Lang],
      body: { ru: 'Это демонстрационный текст документа. Настоящий текст загружается из бэкенда (GET /v1/legal-documents/{id}).\n\n1. Общие положения.\n2. Права и обязанности сторон.\n3. Персональные данные.', kk: 'Бұл құжаттың демонстрациялық мәтіні. Нақты мәтін бэкендтен жүктеледі (GET /v1/legal-documents/{id}).\n\n1. Жалпы ережелер.\n2. Тараптардың құқықтары мен міндеттері.\n3. Дербес деректер.', en: 'This is a demo text. The real text comes from the backend (GET /v1/legal-documents/{id}).\n\n1. General provisions.\n2. Rights and obligations.\n3. Personal data.' }[l as Lang],
      prevailing_language: 'kk',
      translations: (['kk', 'ru', 'en'] as Lang[]).map((x) => ({ language: x, document_id: `doc-${type}-${x}`, is_authoritative: x !== 'en' })),
      operator: { name: '[FOUNDER FULL NAME]', contact_email: 'support@kezin.kz' },
    });
  }

  // report categories and guest complaints (BRQ-11 A1)
  if (path === '/v1/reports/categories' && method === 'GET') {
    return ok(page(Object.entries(REPORT_CATEGORIES).map(([code, l]) => ({ code, label: l[lang], shows_emergency_hint: code === 'r1', allows_image_rights_claim: false }))));
  }
  if (path === '/v1/reports/guest-complaints' && method === 'POST') {
    const c = body as { description?: string; email?: string };
    if (!c.email?.includes('@')) return err(422, 'EMAIL_INVALID', 'Invalid e-mail');
    if ((c.description ?? '').trim().length < 20) return err(422, 'DESCRIPTION_TOO_SHORT', 'Too short');
    return { status: 201, json: { case_number: `K-${Math.floor(100000 + Math.random() * 899999)}`, created_at: new Date().toISOString(), due_at: new Date(Date.now() + 20 * 86400000).toISOString() } };
  }

  // registration (BRQ-01 S5)
  if (path === '/v1/users/registration' && method === 'POST') {
    const r = body as { registration_token?: string; consents?: { c1_granted?: boolean }; date_of_birth?: string; display_name?: string };
    if (r.registration_token !== 'demo-registration') return err(410, 'REGISTRATION_TOKEN_INVALID', 'Expired');
    if (!r.consents?.c1_granted) return err(422, 'CONSENT_REQUIRED', 'Consent required');
    const age = (Date.now() - new Date(r.date_of_birth ?? '').getTime()) / (365.25 * 86400000);
    if (!(age >= 18)) return err(403, 'UNDER_AGE', 'Under age');
    const far = new Date(Date.now() + 30 * 86400000).toISOString();
    return { status: 201, json: { user_id: 'u-me', tokens: { access_token: TOKEN, refresh_token: 'demo-refresh', token_type: 'bearer', access_expires_at: far, refresh_expires_at: far } } };
  }

  // anonymous analytics: accepted and dropped
  if (path === '/v1/analytics/events' && method === 'POST') return { status: 204, json: null };

  // risk acknowledgment (BRQ-01 S6)
  if (path === '/v1/users/me/acknowledgments' && method === 'POST') {
    const denied = requireAuth();
    if (denied) return denied;
    riskAckAccepted = true;
    return { status: 201, json: { type: 'participant', accepted_at: new Date().toISOString(), documents: [] } };
  }

  // signed-in read views
  if (path.startsWith('/v1/users/me') || path.startsWith('/v1/plans') || path.startsWith('/v1/notifications')) {
    const denied = requireAuth();
    if (denied) return denied;
  }
  if (path === '/v1/users/me' && method === 'GET') {
    return ok({ user_id: 'u-me', status: 'active', display_name: 'Ерлан', avatar: null, settings: { interface_language: 'system', effective_language: lang, feed_mode: 'personalized' },
      risk_acknowledgments: {
        participant: { is_current: riskAckAccepted, required_documents: [{ document_type: 'community_rules', version: '1.0' }] },
        organizer: { is_current: false, required_documents: [{ document_type: 'organizer_terms', version: '1.0' }] },
      },
    });
  }
  if (path === '/v1/users/me/profile' && method === 'GET') {
    return ok({
      user_id: 'u-me', display_name: 'Ерлан', avatar: null, cover: null,
      interests: [categories(lang)[0], categories(lang)[3]].map(({ id, name }) => ({ id, name })),
      spoken_languages: ['kk', 'ru'], city: { id: CITY.id, name: CITY_NAMES[lang] }, months_on_platform: 4,
      stats: { events_created: 2, events_attended: 9, reputation: { events_held: 2, attendance_rate_percent: 100, cancellations_90d: 0, force_majeure_cancellations_90d: 0 } },
    });
  }
  if (path === '/v1/plans' && method === 'GET') return ok(page(plans((query.section as 'upcoming' | 'past') ?? 'upcoming', lang)));
  if (path === '/v1/plans/badge' && method === 'GET') return ok({ unread_chat_messages: 2 });
  const unread = () => notifications.filter((x) => !x.is_read && x.counts_in_badge).length;
  if (path === '/v1/notifications' && method === 'GET') return ok(page(notifications));
  if (path === '/v1/notifications/unread-count' && method === 'GET') return ok({ unread_count: unread() });
  if (path === '/v1/notifications/read-all' && method === 'POST') {
    notifications.forEach((x) => (x.is_read = true));
    return ok({ unread_count: 0 });
  }
  if ((m = path.match(/^\/v1\/notifications\/([^/]+)\/read$/)) && method === 'POST') {
    const item = notifications.find((x) => x.notification_id === m![1]);
    if (item) item.is_read = true;
    return ok({ unread_count: unread() });
  }

  return err(404, 'NOT_FOUND', `No mock for ${method} ${path}`);
}
