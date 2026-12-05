// Shared state for server rendering (BRQ-12: pages are rendered on the server, FR-120).
// On the server one request is rendered at a time; this object holds what the page
// reported while rendering: data it needs, HTTP status, redirect and <head> tags.
// In the browser it only carries the data the server already loaded (hydration).

export const isServer = typeof window === 'undefined';

export interface QueryResult {
  ok: boolean;
  data?: unknown;
  /** HTTP status of a failed request (0 = network) */
  status?: number;
  errorCode?: string;
}

export interface HeadMeta {
  title: string;
  description?: string;
  noindex?: boolean;
  alternatePath?: string;
}

export interface RenderState {
  href: string;
  origin: string;
  /** Results by query key. */
  cache: Map<string, QueryResult>;
  /** Queries requested during this render pass that are not in the cache yet. */
  pending: Map<string, () => Promise<unknown>>;
  status: number;
  redirect: string | null;
  meta: HeadMeta | null;
  /** Signed-in and private pages must never be stored in a shared cache (R13). */
  privatePage: boolean;
  /** Language from the kezin_lang cookie or Accept-Language (server only, BRQ-12 S4). */
  preferredLang: string;
}

let state: RenderState = {
  href: '/',
  origin: '',
  cache: new Map(),
  pending: new Map(),
  status: 200,
  redirect: null,
  meta: null,
  privatePage: false,
  preferredLang: 'ru',
};

export function getRenderState(): RenderState {
  return state;
}

export function setRenderState(next: RenderState): void {
  state = next;
}

/** In the browser: data the server put into the page. */
export function hydrateCache(entries: [string, QueryResult][]): void {
  state.cache = new Map(entries);
}

/** A page asks for an HTTP status (404, 410). Only meaningful on the server. */
export function setHttpStatus(status: number): void {
  if (isServer && state.status === 200) state.status = status;
}

export function markPrivatePage(): void {
  if (isServer) state.privatePage = true;
}
