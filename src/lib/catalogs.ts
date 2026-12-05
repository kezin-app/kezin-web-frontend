// Cities, categories and districts are loaded once per language and kept in memory.
import { getCategories, getCities, getDistricts } from '../api/endpoints';
import type { Category, City, District, Lang } from '../api/types';

export interface Catalogs {
  cities: City[];
  categories: Category[];
  districtsByCity: Record<string, District[]>;
}

const cache = new Map<string, Promise<Catalogs>>();

export function loadCatalogs(lang: Lang, citySlug: string): Promise<Catalogs> {
  const key = `${lang}:${citySlug}`;
  let p = cache.get(key);
  if (!p) {
    p = (async () => {
      const cities = (await getCities()).items;
      const city = cities.find((c) => c.slug === citySlug);
      const [categories, districts] = await Promise.all([
        getCategories(city?.id).then((r) => r.items),
        city ? getDistricts(city.id).then((r) => r.items) : Promise.resolve<District[]>([]),
      ]);
      return { cities, categories: [...categories].sort((a, b) => a.position - b.position), districtsByCity: city ? { [city.id]: districts } : {} };
    })();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p;
}
