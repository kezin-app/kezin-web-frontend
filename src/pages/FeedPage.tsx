// City Feed (BRQ-12 S5 step 3) and category / district pages (S2).
// URL: /{lang}/{city} · /{lang}/{city}/{category} · /{lang}/{city}/{category}/{district}
// Layout (Figma 20 · BRQ-12 «Лента», «Категория»): title + subtitle, chip row, ticket cards in 1/2/3 columns,
// neighbour pages as Assist chips under the cards; empty page — illustration + «Создать встречу».
import { getFeed } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { EventCard } from '../components/EventParts';
import { SkeletonCards } from '../components/Feedback';
import { useHandoff } from '../components/Handoff';
import { ErrorState, Pager, StateView } from '../components/ui';
import { useI18n } from '../i18n';
import { loadCatalogs } from '../lib/catalogs';
import { useMeta, useQuery } from '../lib/hooks';
import { Link, navigate, useLocation } from '../lib/router';
import { NotFoundPage } from './NotFoundPage';

interface Props {
  citySlug: string;
  categorySlug?: string;
  districtSlug?: string;
}

export function FeedPage({ citySlug, categorySlug, districtSlug }: Props) {
  const { lang, t, path } = useI18n();
  const { signedIn, me } = useAuth();
  const { search, pathname } = useLocation();
  const handoff = useHandoff();
  const page = Math.max(1, Number(search.get('page') ?? 1) || 1);

  const catalogs = useQuery(`catalogs:${lang}:${citySlug}`, () => loadCatalogs(lang, citySlug));
  const cat = catalogs.data;
  const city = cat?.cities.find((c) => c.slug === citySlug);
  const category = categorySlug ? cat?.categories.find((c) => c.slug === categorySlug) : undefined;
  const district = districtSlug && city ? cat?.districtsByCity[city.id]?.find((d) => d.slug === districtSlug) : undefined;
  const unknownSlug = !!cat && (!city || (!!categorySlug && !category) || (!!districtSlug && !district));

  // Only the city Feed of a signed-in user is personalized; guests and category pages get one list for everyone (R6).
  const personalized = signedIn && !categorySlug && me?.settings.feed_mode !== 'non_personalized';

  const feedKey = city && !unknownSlug ? `feed:${lang}:${city.id}:${category?.id ?? ''}:${district?.id ?? ''}:${page}:${personalized ? 'p' : 'g'}` : null;
  const feed = useQuery(feedKey, () =>
    getFeed({ cityId: city!.id, categoryId: category?.id, districtId: district?.id, page, personalized }),
  );

  const items = feed.data?.items ?? [];
  const isEmpty = feed.status === 'success' && items.length === 0;

  const title = !city
    ? t('navFeed')
    : category
      ? district
        ? t('categoryDistrictTitle', { category: category.name, district: district.name })
        : t('categoryTitle', { category: category.name, city: city.name })
      : personalized
        ? t('feedTitlePersonal', { city: city.name })
        : t('feedTitleCity', { city: city.name });
  const subtitle =
    category && city ? t('categoryIntro', { category: category.name, city: city.name }) : personalized ? t('feedSubtitlePersonal2') : t('feedSubtitleGuest');

  useMeta({
    title,
    description: category && city ? t('categoryIntro', { category: category.name, city: city.name }) : t('metaDescription'),
    // Empty pages and the personalized feed are not indexed (A7, R6).
    noindex: isEmpty || personalized,
    alternatePath: `/${citySlug}${categorySlug ? `/${categorySlug}` : ''}${districtSlug ? `/${districtSlug}` : ''}`,
  });

  if (catalogs.status === 'error') return <ErrorState error={catalogs.error} title={t('feedErrorTitle')} onRetry={catalogs.reload} />;
  if (unknownSlug) return <NotFoundPage />; // A8

  const districts = (city && cat?.districtsByCity[city.id]) ?? [];
  const base = `/${citySlug}`;
  const chip = (key: string, to: string, label: string, active: boolean) => (
    <Link key={key} to={path(to)} className={`filter-chip${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined}>
      {label}
    </Link>
  );

  // Create (A13): guest → sign-in first, then the «Open in the app» dialog.
  const onCreate = () => {
    if (signedIn) handoff({ reason: 'create', appPath: 'create' });
    else navigate(`${path('/sign-in')}?next=${encodeURIComponent(`${pathname}?handoff=create`)}`);
  };

  // Neighbour pages under the cards (Figma: Shared/Chip/Assist) — internal links between catalog pages.
  const neighbours = category
    ? district
      ? districts.filter((d) => d.id !== district.id).map((d) => ({ key: d.id, to: `${base}/${category.slug}/${d.slug}`, label: d.name }))
      : (cat?.categories ?? []).filter((c) => c.id !== category.id).map((c) => ({ key: c.id, to: `${base}/${c.slug}`, label: c.name }))
    : [];

  return (
    <div className="content">
      <header className="page-head">
        <h1 className="t-headline">{title}</h1>
        <p className="t-body-l">{subtitle}</p>
      </header>

      {category ? (
        districts.length > 0 && (
          <nav className="filters" aria-label={t('filterDistricts')}>
            {chip('all', `${base}/${category.slug}`, t('allDistricts'), !district)}
            {districts.map((d) => chip(d.id, `${base}/${category.slug}/${d.slug}`, d.name, district?.id === d.id))}
          </nav>
        )
      ) : (
        <nav className="filters" aria-label={t('filterCategories')}>
          {chip('all', base, personalized ? t('chipForYou') : t('filterAll'), true)}
          {cat?.categories.map((c) => chip(c.id, `${base}/${c.slug}`, c.name, false))}
        </nav>
      )}

      {(catalogs.status === 'loading' || feed.status === 'loading') && <SkeletonCards />}
      {feed.status === 'error' && <ErrorState error={feed.error} title={t('feedErrorTitle')} onRetry={feed.reload} />}
      {isEmpty && (
        <StateView illustration="empty" title={t('emptyTitle')} text={category ? t('emptyCategoryText', { category: category.name }) : t('emptyFeedText')}>
          <button type="button" className="btn btn--primary btn--block" onClick={onCreate}>
            {t('createEvent')}
          </button>
        </StateView>
      )}
      {feed.status === 'success' && items.length > 0 && (
        <>
          <div className="cards">
            {items.map((e) => (
              <EventCard key={e.event_id} event={e} />
            ))}
          </div>
          <Pager data={feed.data.pagination} onPage={(p) => navigate(p === 1 ? pathname : `${pathname}?page=${p}`)} />
        </>
      )}
      {neighbours.length > 0 && (
        <nav className="neighbours" aria-label={category ? t('filterCategories') : t('filterDistricts')}>
          {neighbours.map((n) => chip(n.key, n.to, n.label, false))}
        </nav>
      )}
    </div>
  );
}
