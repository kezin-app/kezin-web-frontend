// A very small router on top of the browser History API, also usable on the server.
// Enough for this site's URL patterns (BRQ-12 4.3); no extra library needed.
import { useEffect, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';
import { getRenderState, isServer } from './ssr';

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  window.addEventListener('kezin:navigate', onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener('kezin:navigate', onChange);
  };
}

const getHref = () => window.location.pathname + window.location.search;
// During hydration React asks for the "server" value: in the browser it is the current address.
const getServerHref = () => (isServer ? getRenderState().href : getHref());

/** Current path + query, re-renders on navigation. */
export function useLocation(): { pathname: string; search: URLSearchParams; href: string } {
  const href = useSyncExternalStore(subscribe, getHref, getServerHref);
  const url = new URL(href, 'http://local');
  return { pathname: url.pathname, search: url.searchParams, href };
}

export function navigate(to: string, opts: { replace?: boolean } = {}): void {
  if (isServer) {
    getRenderState().redirect ??= to;
    return;
  }
  if (to === getHref()) return;
  if (opts.replace) window.history.replaceState(null, '', to);
  else window.history.pushState(null, '', to);
  window.dispatchEvent(new Event('kezin:navigate'));
  if (!opts.replace) window.scrollTo(0, 0);
}

/** Matches "/:lang/e/:id" against "/ru/e/42" → { lang: 'ru', id: '42' }. */
export function matchPath(pattern: string, pathname: string): Record<string, string> | null {
  const p = pattern.split('/').filter(Boolean);
  const a = pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  if (p.length !== a.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) {
      try {
        params[p[i].slice(1)] = decodeURIComponent(a[i]);
      } catch {
        return null;
      }
    } else if (p[i] !== a[i]) return null;
  }
  return params;
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { to: string; replace?: boolean };

export function Link({ to, replace, onClick, ...rest }: LinkProps) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (rest.target && rest.target !== '_self') return;
    e.preventDefault();
    navigate(to, { replace });
  };
  return <a href={to} onClick={handle} {...rest} />;
}

/** Redirect: an HTTP 302 on the server, a history replace in the browser. */
export function Redirect({ to }: { to: string }) {
  if (isServer) getRenderState().redirect ??= to;
  useEffect(() => navigate(to, { replace: true }), [to]);
  return null;
}
