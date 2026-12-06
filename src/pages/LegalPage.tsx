import type { ReactNode } from 'react';
import { isApiError } from '../api/client';
import { api } from '../api/endpoints';
import type { LegalDocumentType } from '../api/types';
import { ErrorState, NotFoundState } from '../components/ErrorState';
import { Loading } from '../components/ui';
import { useI18n } from '../i18n';
import { useDocumentMeta } from '../lib/meta';
import { useAsync } from '../lib/useAsync';

const TYPES: LegalDocumentType[] = [
  'terms_of_service',
  'privacy_policy',
  'personal_data_consent',
  'consent_c2_location',
  'consent_c5_marketing',
  'community_rules',
  'organizer_terms',
  'moderation_policy',
];

/** Current version of a legal document in the page language (GET /v1/legal-documents). */
export function LegalPage({ type }: { type: string }) {
  const { t, lang, fmt } = useI18n();
  const valid = (TYPES as string[]).includes(type);
  const state = useAsync(
    async () => {
      const list = await api.legalDocuments(lang, type);
      const current = list.items.find((d) => d.status === 'effective') ?? list.items[0];
      if (!current) return null;
      return api.legalDocument(current.document_id);
    },
    [type, lang],
    valid,
  );

  useDocumentMeta({
    title: `${valid ? t.docs[type as LegalDocumentType] : t.docs.notFound} — Kezin`,
    alternatePath: valid ? `/legal/${type}` : undefined,
    noindex: !valid,
    lang,
  });

  if (!valid) return <NotFoundState />;
  if (state.loading) return <Loading label={t.common.loading} />;
  if (state.error) {
    if (isApiError(state.error) && state.error.status === 404) return <NotFoundState />;
    return <ErrorState error={state.error} onRetry={state.reload} />;
  }
  const doc = state.data;
  if (!doc) return <NotFoundState />;

  return (
    <article className="stack-16" style={{ maxWidth: 760 }}>
      <h1 className="t-headline-large">{doc.title}</h1>
      <p className="t-body-small muted">
        {t.docs.version(doc.version)} · {t.docs.effectiveFrom(fmt.shortWhen(doc.effective_at))}
      </p>
      {doc.summary && <div className="notice t-body-medium">{renderMarkdown(doc.summary)}</div>}
      <div className="t-body-large stack-12">{renderMarkdown(doc.body)}</div>
    </article>
  );
}

/** Minimal Markdown → React (headings, lists, paragraphs, **bold**, links). No raw HTML is rendered. */
export function renderMarkdown(source: string): ReactNode[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const out: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];

  const flushPara = () => {
    if (para.length) out.push(<p key={`p${out.length}`} style={{ margin: 0 }}>{inline(para.join(' '))}</p>);
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const items = list.items.map((it, i) => <li key={i}>{inline(it)}</li>);
    out.push(
      list.ordered ? (
        <ol key={`l${out.length}`} style={{ margin: 0, paddingLeft: 24 }}>{items}</ol>
      ) : (
        <ul key={`l${out.length}`} style={{ margin: 0, paddingLeft: 24 }}>{items}</ul>
      ),
    );
    list = null;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (!line.trim()) {
      flushPara();
      flushList();
    } else if (heading) {
      flushPara();
      flushList();
      const level = heading[1].length;
      const cls = level <= 1 ? 't-headline-small' : level === 2 ? 't-title-large' : 't-title-medium';
      out.push(
        <p key={`h${out.length}`} className={cls} role="heading" aria-level={Math.min(level + 1, 6)} style={{ marginTop: 8 }}>
          {inline(heading[2])}
        </p>,
      );
    } else if (bullet || numbered) {
      flushPara();
      const ordered = !!numbered;
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push((bullet ?? numbered)![1]);
    } else if (/^\s*\|/.test(line)) {
      flushPara();
      flushList();
      if (!/^\s*\|[\s:|-]+\|\s*$/.test(line)) {
        out.push(
          <p key={`t${out.length}`} style={{ margin: 0 }}>
            {inline(line.split('|').map((c) => c.trim()).filter(Boolean).join(' · '))}
          </p>,
        );
      }
    } else {
      flushList();
      para.push(line.trim());
    }
  }
  flushPara();
  flushList();
  return out;
}

function inline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1]) parts.push(<strong key={m.index}>{m[1]}</strong>);
    else {
      const href = m[3];
      const safe = /^(https?:|mailto:|\/)/.test(href) ? href : '#';
      parts.push(
        <a key={m.index} className="link" href={safe} target={safe.startsWith('/') ? undefined : '_blank'} rel="noopener noreferrer">
          {m[2]}
        </a>,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
