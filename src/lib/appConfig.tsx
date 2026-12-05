// /v1/app-config: version gate, map tiles and limits, maintenance window.
// Loaded once in the browser; pages work with defaults until it arrives.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getAppConfig } from '../api/endpoints';
import type { AppConfig } from '../api/types';

export const DEFAULT_MAP: AppConfig['map'] = {
  tile_url_template: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution_text: '© OpenStreetMap contributors',
  attribution_url: 'https://www.openstreetmap.org/copyright',
  min_zoom: 10,
  max_zoom: 18,
  default_center: { lat: 43.2389, lng: 76.8897 },
};

export const DEFAULT_LIMITS: AppConfig['limits'] = {
  minimum_age_years: 18,
  display_name_min_length: 2,
  display_name_max_length: 40,
  report_description_min_length: 20,
  report_description_max_length: 1000,
};

const AppConfigContext = createContext<AppConfig | null>(null);

export function AppConfigProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<AppConfig | null>(null);
  useEffect(() => {
    getAppConfig().then(setValue).catch(() => undefined);
  }, []);
  return <AppConfigContext.Provider value={value}>{children}</AppConfigContext.Provider>;
}

export function useAppConfig(): AppConfig | null {
  return useContext(AppConfigContext);
}

export function useLimits(): AppConfig['limits'] {
  return { ...DEFAULT_LIMITS, ...(useContext(AppConfigContext)?.limits ?? {}) };
}

/** "1.2.10" > "1.2.9" */
export function isOlder(current: string, latest: string): boolean {
  const a = current.split('.').map(Number);
  const b = latest.split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d < 0;
  }
  return false;
}
