import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import { LANGS } from '../i18n';
import { getRenderState, isServer, type HeadMeta, type QueryResult } from './ssr';

export type AsyncState<T> =
  | { status: 'loading'; data?: undefined; error?: undefined }
  | { status: 'success'; data: T; error?: undefined }
  | { status: 'error'; data?: undefined; error: unknown };

function fromResult<T>(r: QueryResult): AsyncState<T> {
  return r.ok
    ? { status: 'success', data: r.data as T }
    : { status: 'error', error: new ApiError(r.status ?? -1, 'error', r.errorCode) };
}

export function toResult(p: Promise<unknown>): Promise<QueryResult> {
  return p.then(
    (data) => ({ ok: true, data }),
    (e: unknown) => ({ ok: false, status: e instanceof ApiError ? e.status : -1, errorCode: e instanceof ApiError ? e.errorCode : undefined }),
  );
}

/**
 * Loads data for a key. On the server the first render pass collects the keys, the server
 * loads them and renders again with the data (so the HTML already has the content).
 * In the browser the data from the server is used once, then the key is loaded normally.
 * A `null` key means "nothing to load".
 */
export function useQuery<T>(key: string | null, load: () => Promise<T>): AsyncState<T> & { reload: () => void } {
  const rs = getRenderState();
  const loadRef = useRef(load);
  loadRef.current = load;

  if (isServer) {
    if (key === null) return { status: 'loading', reload: () => undefined };
    const cached = rs.cache.get(key);
    if (cached) return { ...fromResult<T>(cached), reload: () => undefined };
    if (!rs.pending.has(key)) rs.pending.set(key, load);
    return { status: 'loading', reload: () => undefined };
  }

  // eslint-disable-next-line react-hooks/rules-of-hooks
  return useClientQuery(key, loadRef);
}

function useClientQuery<T>(key: string | null, loadRef: { current: () => Promise<T> }) {
  const rs = getRenderState();
  const [state, setState] = useState<AsyncState<T>>(() => {
    const cached = key ? rs.cache.get(key) : undefined;
    return cached ? fromResult<T>(cached) : { status: 'loading' };
  });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (key === null) return;
    const cached = rs.cache.get(key);
    if (cached && tick === 0) {
      // Data from the server: use it once, later visits load fresh data.
      rs.cache.delete(key);
      setState(fromResult<T>(cached));
      return;
    }
    let cancelled = false;
    setState({ status: 'loading' });
    loadRef.current().then(
      (data) => !cancelled && setState({ status: 'success', data }),
      (error: unknown) => !cancelled && setState({ status: 'error', error }),
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

function setTag(selector: string, create: () => HTMLElement, attrs: Record<string, string>) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
}

/** Sets <title>, description, robots and hreflang links (R4, R7). On the server they go into the HTML. */
export function useMeta(meta: HeadMeta): void {
  if (isServer) getRenderState().meta = meta;
  const { title, description, noindex, alternatePath } = meta;
  useEffect(() => {
    document.title = title ? `${title} · Kezin` : 'Kezin';
    if (description) setTag('meta[name="description"]', () => Object.assign(document.createElement('meta'), { name: 'description' }), { content: description });
    setTag('meta[name="robots"]', () => Object.assign(document.createElement('meta'), { name: 'robots' }), {
      content: noindex ? 'noindex, nofollow' : 'index, follow',
    });
    document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((el) => el.remove());
    if (alternatePath !== undefined && !noindex) {
      document.head.insertAdjacentHTML('beforeend', hreflangLinks(window.location.origin, alternatePath));
    }
  }, [title, description, noindex, alternatePath]);
}

export function hreflangLinks(origin: string, alternatePath: string): string {
  const links = LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${origin}/${l}${alternatePath}">`);
  links.push(`<link rel="alternate" hreflang="x-default" href="${origin}${alternatePath || '/'}">`);
  return links.join('');
}
