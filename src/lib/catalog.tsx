import { createContext, useContext, type ReactNode } from 'react';
import { api } from '../api/endpoints';
import type { Category, City } from '../api/types';
import { useAsync } from './useAsync';

type CatalogValue = {
  cities: City[];
  categories: Category[];
  defaultCity: City | null;
  loading: boolean;
  error: unknown;
  reload: () => void;
  cityBySlug: (slug: string) => City | undefined;
  categoryBySlug: (slug: string) => Category | undefined;
};

const CatalogContext = createContext<CatalogValue | null>(null);

/** Cities and categories, localized by the page language (Accept-Language). */
export function CatalogProvider({ lang, children }: { lang: string; children: ReactNode }) {
  const state = useAsync(async () => {
    const cities = (await api.cities()).items;
    const defaultCity = cities.find((c) => c.is_default) ?? cities[0] ?? null;
    const categories = (await api.categories(defaultCity?.id)).items.sort((a, b) => a.position - b.position);
    return { cities, categories, defaultCity };
  }, [lang]);

  const cities = state.data?.cities ?? [];
  const categories = state.data?.categories ?? [];
  const value: CatalogValue = {
    cities,
    categories,
    defaultCity: state.data?.defaultCity ?? null,
    loading: state.loading && !state.data,
    error: state.error,
    reload: state.reload,
    cityBySlug: (slug) => cities.find((c) => c.slug === slug),
    categoryBySlug: (slug) => categories.find((c) => c.slug === slug),
  };
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogValue {
  const value = useContext(CatalogContext);
  if (!value) throw new Error('useCatalog must be used inside CatalogProvider');
  return value;
}
