import { useEffect } from 'react';
import { LANGS, type Lang } from '../i18n';

type MetaOptions = {
  title: string;
  description?: string;
  /** Private pages, signed-in pages, walls and empty lists: noindex, nofollow (BRQ-12 R4). */
  noindex?: boolean;
  /** Path without the language prefix, e.g. `/e/123`. Adds hreflang alternates for public pages (R7). */
  alternatePath?: string;
  lang: Lang;
};

const MANAGED = 'data-kezin-meta';

function setMeta(name: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/**
 * Sets title, robots, description and hreflang links. The browser app cannot send HTTP status
 * codes or server-rendered HTML; see README → "SEO and SSR" for how to serve these server-side.
 */
export function useDocumentMeta({ title, description, noindex, alternatePath, lang }: MetaOptions) {
  useEffect(() => {
    document.title = title;
    document.documentElement.lang = lang;
    setMeta('robots', noindex ? 'noindex, nofollow' : 'index, follow');
    if (description) setMeta('description', description);

    document.head.querySelectorAll(`link[${MANAGED}]`).forEach((el) => el.remove());
    if (!noindex && alternatePath !== undefined) {
      const origin = window.location.origin;
      const add = (hreflang: string, href: string) => {
        const link = document.createElement('link');
        link.rel = 'alternate';
        link.hreflang = hreflang;
        link.href = href;
        link.setAttribute(MANAGED, '');
        document.head.appendChild(link);
      };
      LANGS.forEach((l) => add(l, `${origin}/${l}${alternatePath}`));
      add('x-default', `${origin}${alternatePath || '/'}`);
      const canonical = document.createElement('link');
      canonical.rel = 'canonical';
      canonical.href = `${origin}/${lang}${alternatePath}`;
      canonical.setAttribute(MANAGED, '');
      document.head.appendChild(canonical);
    }
  }, [title, description, noindex, alternatePath, lang]);
}
