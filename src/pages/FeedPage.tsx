import { useMemo } from 'react';
import { api } from '../api/endpoints';
import type { FeedItem } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { EventCard } from '../components/EventCard';
import { ErrorState, NotFoundState } from '../components/ErrorState';
import { useHandoff } from '../components/Handoff';
import { Button, Loading, EmptyIllustration, StateView, useToast } from '../components/ui';
import { useI18n } from '../i18n';
import { useCatalog } from '../lib/catalog';
import { useDocumentMeta } from '../lib/meta';
import { paths } from '../lib/paths';
import { Link, useRouter, useSearchParams } from '../lib/router';
import { useAsync } from '../lib/useAsync';
import { stubStatusForFeed } from './eventStatus';

type FeedPageProps = { citySlug: string; categorySlug?: string; districtSlug?: string };

/**
 * City Feed (BRQ-12 S5 step 3) and category / district pages (S2).
 * Guests and category pages: published public events by start time, the same for everyone.
 * Signed-in Feed: ranked by the backend as in the app (BRQ-03 R4) unless the user turned it off.
 */
export function FeedPage({ citySlug, categorySlug, districtSlug }: FeedPageProps) {
  const { t, lang } = useI18n();
  const { signedIn, me } = useAuth();
  const catalog = useCatalog();
  const { navigate, location } = useRouter();
  const search = useSearchParams();
  const page = Math.max(1, Number(search.get('page')) || 1);

  const city = catalog.cityBySlug(citySlug);
  const category = categorySlug ? catalog.categoryBySlug(categorySlug) : undefined;

  const districtsState = useAsync(() => api.districts(city!.id).then((r) => r.items), [city?.id, lang], !!city);
  const districts = districtsState.data ?? [];
  const district = districtSlug ? districts.find((d) => d.slug === districtSlug) : undefined;

  const isCategoryPage = !!categorySlug;
  const byStartTime = isCategoryPage || !signedIn;
  const ready = !!city && (!categorySlug || !!category) && (!districtSlug || !!district);

  const feed = useAsync(
    () =>
      api.feed({
        city_id: city!.id,
        district_id: district?.id,
        category_ids: category ? [category.id] : undefined,
        page_number: page,
        limit: 50,
        sort_key: byStartTime ? 'start_at' : undefined,
      }),
    [city?.id, district?.id, category?.id, page, byStartTime, signedIn, lang],
    ready,
  );

  const items = feed.data?.items ?? [];
  const empty = !feed.loading && !feed.error && items.length === 0;
  const personalized = signedIn && !isCategoryPage && me?.settings.feed_mode !== 'non_personalized';

  let title = '';
  let intro = '';
  if (city) {
    if (category && district) title = t.feed.categoryDistrictTitle(category.name, district.name);
    else if (category) title = t.feed.categoryTitle(category.name, city.name);
    else title = personalized ? t.feed.titlePersonal(city.name) : t.feed.titleGuest(city.name);
    if (category) intro = t.feed.categoryIntro(category.name);
    else intro = !signedIn ? t.feed.introGuest : personalized ? t.feed.introPersonal : t.feed.introNonPersonal;
  }

  const alternatePath = useMemo(() => {
    const prefix = `/${lang}`;
    return location.pathname.startsWith(prefix) ? location.pathname.slice(prefix.length) : location.pathname;
  }, [location.pathname, lang]);

  useDocumentMeta({
    title: city ? (category ? `${title} — Kezin` : t.feed.pageTitle(city.name)) : 'Kezin',
    description: intro,
    // Signed-in personalized feed and empty pages are not indexed (R6, A7).
    noindex: (signedIn && !isCategoryPage) || empty,
    alternatePath: signedIn && !isCategoryPage ? undefined : alternatePath,
    lang,
  });

  if (catalog.loading || (districtSlug && districtsState.loading && !districtsState.data)) return <Loading label={t.common.loading} />;
  if (catalog.error) return <ErrorState error={catalog.error} onRetry={catalog.reload} />;
  if (!city || (categorySlug && !category) || (districtSlug && !districtsState.loading && !district)) {
    return <NotFoundState />;
  }

  const goPage = (n: number) => {
    const params = new URLSearchParams(location.search);
    if (n <= 1) params.delete('page');
    else params.set('page', String(n));
    const q = params.toString();
    navigate(`${location.pathname}${q ? `?${q}` : ''}`);
  };

  return (
    <>
      <div className="page__intro">
        <h1 className="t-headline-large">{title}</h1>
        <p className="t-body-large muted">{intro}</p>
        <nav className="chip-row" aria-label={t.feed.categories}>
          <Link className="chip" to={paths.feed(lang, city.slug)} aria-current={!category ? 'page' : undefined}>
            {signedIn ? t.feed.forYou : t.feed.all}
          </Link>
          {catalog.categories.map((c) => (
            <Link
              key={c.id}
              className="chip"
              to={paths.category(lang, city.slug, c.slug)}
              aria-current={category?.id === c.id && !district ? 'page' : undefined}
            >
              {c.name}
            </Link>
          ))}
        </nav>
      </div>

      {feed.loading && !feed.data ? (
        <Loading label={t.common.loading} />
      ) : feed.error ? (
        <ErrorState error={feed.error} onRetry={feed.reload} />
      ) : empty ? (
        <EmptyFeed citySlug={city.slug} />
      ) : (
        <FeedGrid
          items={items}
          onSavedChange={(eventId, saved) =>
            feed.setData((prev) => ({
              ...prev!,
              items: prev!.items.map((i) =>
                i.event_id === eventId
                  ? { ...i, viewer: { participation_status: null, waitlist_position: null, ...i.viewer, is_saved: saved } }
                  : i,
              ),
            }))
          }
        />
      )}

      {feed.data && feed.data.pagination.total_pages > 1 && (
        <nav className="pagination" aria-label={t.common.page(page, feed.data.pagination.total_pages)}>
          <Button variant="outlined" small disabled={!feed.data.pagination.has_previous} onClick={() => goPage(page - 1)}>
            {t.common.prev}
          </Button>
          <span className="t-body-medium muted">{t.common.page(page, feed.data.pagination.total_pages)}</span>
          <Button variant="outlined" small disabled={!feed.data.pagination.has_next} onClick={() => goPage(page + 1)}>
            {t.common.next}
          </Button>
        </nav>
      )}

      {category && districts.length > 0 && (
        <section className="stack-12" aria-labelledby="districts-head">
          <h2 id="districts-head" className="t-title-medium">
            {t.feed.districts}
          </h2>
          <div className="chip-row">
            {districts.map((d) => (
              <Link
                key={d.id}
                className="chip"
                to={paths.category(lang, city.slug, category.slug, d.slug)}
                aria-current={district?.id === d.id ? 'page' : undefined}
              >
                {category.name} · {d.name}
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function FeedGrid({ items, onSavedChange }: { items: FeedItem[]; onSavedChange: (eventId: string, saved: boolean) => void }) {
  const { t, lang } = useI18n();
  const { signedIn } = useAuth();
  const { navigate, location } = useRouter();
  const toast = useToast();

  const toggleSave = async (item: FeedItem) => {
    if (!signedIn) {
      navigate(paths.signIn(lang, location.pathname + location.search));
      return;
    }
    const saved = !!item.viewer?.is_saved;
    try {
      if (saved) await api.unsaveEvent(item.event_id);
      else await api.saveEvent(item.event_id);
      onSavedChange(item.event_id, !saved);
    } catch {
      toast(t.errors.generic);
    }
  };

  return (
    <div className="event-grid">
      {items.map((item) => (
        <EventCard
          key={item.event_id}
          data={{
            eventId: item.event_id,
            href: paths.event(lang, item.event_id),
            title: item.title,
            startAt: item.start_at,
            cover: item.cover,
            locationLabel: [item.district?.name, item.location_label].filter(Boolean).join(' · '),
            joined: item.joined_count,
            capacity: item.capacity,
            restrictionLabel: item.restriction_label,
          }}
          stubStatus={stubStatusForFeed(item, t)}
          saved={signedIn ? !!item.viewer?.is_saved : false}
          onToggleSave={() => toggleSave(item)}
        />
      ))}
    </div>
  );
}

function EmptyFeed({ citySlug }: { citySlug: string }) {
  const { t, lang } = useI18n();
  const openHandoff = useHandoff();
  const { signedIn } = useAuth();
  const { navigate, location } = useRouter();
  return (
    <StateView illustration={<EmptyIllustration />} title={t.feed.emptyTitle} text={t.feed.emptyText}>
      <div className="row-8" style={{ justifyContent: 'center' }}>
        <Link className="btn btn--outlined" to={paths.feed(lang, citySlug)}>
          {t.common.toFeed}
        </Link>
        <Button
          icon="plus"
          onClick={() =>
            signedIn
              ? openHandoff({ kind: 'create' })
              : navigate(paths.signIn(lang, location.pathname, { handoff: 'create' }))
          }
        >
          {t.feed.createInApp}
        </Button>
      </div>
    </StateView>
  );
}
