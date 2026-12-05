// Server entry (BRQ-12 FR-120: public pages are rendered on the server).
// Renders a page to HTML with its data, HTTP status (200 / 302 / 404 / 410), <head> tags
// (title, robots, hreflang) and cache policy. Used by server.mjs.
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './App';
import { setServerApiBase } from './api/client';
import { hreflangLinks, toResult } from './lib/hooks';
import { setRenderState, type RenderState } from './lib/ssr';

export interface RenderRequest {
  url: string;
  origin: string;
  acceptLanguage?: string;
  cookie?: string;
  apiBase: string;
}

export interface RenderResponse {
  status: number;
  redirect?: string;
  html: string;
  head: string;
  data: string;
  cacheControl: string;
}

function preferredLang(cookie = '', acceptLanguage = ''): string {
  const fromCookie = /(?:^|;\s*)kezin_lang=(kk|ru|en)\b/.exec(cookie)?.[1];
  if (fromCookie) return fromCookie;
  const langs = acceptLanguage
    .split(',')
    .map((part) => {
      const [tag, q] = part.trim().split(';q=');
      return { tag: tag.slice(0, 2).toLowerCase(), q: q ? Number(q) : 1 };
    })
    .sort((a, b) => b.q - a.q);
  return langs.find((l) => ['kk', 'ru', 'en'].includes(l.tag))?.tag ?? 'ru';
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Rendering uses shared module state, so requests are rendered one after another.
let queue: Promise<unknown> = Promise.resolve();

export function render(req: RenderRequest): Promise<RenderResponse> {
  const run = queue.then(() => renderNow(req));
  queue = run.catch(() => undefined);
  return run;
}

async function renderNow(req: RenderRequest): Promise<RenderResponse> {
  setServerApiBase(req.apiBase);
  const state: RenderState = {
    href: req.url,
    origin: req.origin,
    cache: new Map(),
    pending: new Map(),
    status: 200,
    redirect: null,
    meta: null,
    privatePage: false,
    preferredLang: preferredLang(req.cookie, req.acceptLanguage),
  };

  let html = '';
  // Each pass renders the page; data the page asked for is loaded and the page is rendered again.
  for (let pass = 0; pass < 5; pass++) {
    state.pending = new Map();
    state.status = 200;
    state.meta = null;
    state.privatePage = false;
    setRenderState(state);
    html = renderToString(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    if (state.redirect) {
      return { status: 302, redirect: state.redirect, html: '', head: '', data: '[]', cacheControl: 'no-store' };
    }
    if (state.pending.size === 0) break;
    const entries = [...state.pending.entries()];
    const results = await Promise.all(entries.map(([, load]) => toResult(load())));
    entries.forEach(([key], i) => state.cache.set(key, results[i]));
  }

  // React puts resource hints (e.g. <link rel="preload" as="image">) before the app markup;
  // they belong in <head>, otherwise the browser's hydration would not match the markup.
  const hints: string[] = [];
  html = html.replace(/^(?:<link [^>]*\/?>)+/, (m) => {
    hints.push(m);
    return '';
  });

  const meta = state.meta;
  const headParts: string[] = [...hints];
  if (meta) {
    headParts.push(`<title>${escapeHtml(meta.title ? `${meta.title} · Kezin` : 'Kezin')}</title>`);
    if (meta.description) headParts.push(`<meta name="description" content="${escapeHtml(meta.description)}">`);
    headParts.push(`<meta name="robots" content="${meta.noindex ? 'noindex, nofollow' : 'index, follow'}">`);
    if (!meta.noindex && meta.alternatePath !== undefined) headParts.push(hreflangLinks(req.origin, meta.alternatePath));
  }
  const lang = req.url.split('/')[1] ?? 'ru';

  return {
    status: state.status,
    html,
    head: headParts.join('\n    ') + `\n    <meta name="kezin-lang" content="${escapeHtml(lang)}">`,
    data: JSON.stringify([...state.cache.entries()]).replace(/</g, '\\u003c'),
    // Public pages: shared cache up to 5 minutes (R5). Private links, signed-in pages and errors: never shared (R13).
    cacheControl: state.privatePage || state.status !== 200 ? 'private, no-store' : 'public, max-age=300',
  };
}
