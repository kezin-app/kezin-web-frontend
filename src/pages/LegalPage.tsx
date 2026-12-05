// Legal documents without sign-in (BRQ-14 S2): summary first, then the full text,
// version and effective date; KZ/RU authoritative, the Kazakh text prevails (R4).
// URLs: /{lang}/legal (list) · /{lang}/legal?type=privacy_policy · /{lang}/legal/{documentId}
import { getLegalDocument, getLegalDocuments } from '../api/endpoints';
import type { LegalDocItem } from '../api/types';
import { SkeletonPage } from '../components/Feedback';
import { ErrorState, StateView } from '../components/ui';
import { useI18n } from '../i18n';
import { useMeta, useQuery } from '../lib/hooks';
import { Link, useLocation } from '../lib/router';
import { setHttpStatus } from '../lib/ssr';
import { ApiError } from '../api/client';

export function LegalPage({ documentId }: { documentId?: string }) {
  const { lang, path } = useI18n();
  const { search } = useLocation();
  const type = search.get('type');
  const list = useQuery(`legal:${lang}`, () => getLegalDocuments(lang));
  const fromType = type ? list.data?.items.find((d) => d.document_type === type)?.document_id : undefined;
  const id = documentId ?? fromType;

  if (!id) {
    if (type && list.status === 'success') setHttpStatus(404);
    return <LegalList items={list.data?.items} loading={list.status === 'loading'} error={list.error} onRetry={list.reload} notFound={!!type && list.status === 'success'} />;
  }
  return <LegalDocument id={id} key={id} back={path('/legal')} />;
}

function LegalList({ items, loading, error, onRetry, notFound }: { items?: LegalDocItem[]; loading: boolean; error?: unknown; onRetry: () => void; notFound: boolean }) {
  const { t, path } = useI18n();
  useMeta({ title: t('legalTitle'), alternatePath: '/legal' });
  if (notFound) return <StateView illustration="not_found" title={t('legalNotFoundTitle')} />;
  if (loading) return <SkeletonPage />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  return (
    <div className="page page--reading">
      <h1 className="page-title">{t('legalTitle')}</h1>
      <ul className="list-group">
        {items?.map((d) => (
          <li key={d.document_id}>
            <Link className="list-item" to={path(`/legal/${d.document_id}`)}>
              <span className="list-item__title">{d.title}</span>
              <span className="list-item__meta">{d.version}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LegalDocument({ id, back }: { id: string; back: string }) {
  const { t, date, path } = useI18n();
  const doc = useQuery(`legal-doc:${id}`, () => getLegalDocument(id));
  const notFound = doc.status === 'error' && doc.error instanceof ApiError && doc.error.status === 404;
  if (notFound) setHttpStatus(404);
  useMeta({ title: doc.data?.title ?? t('legalTitle'), noindex: notFound, alternatePath: doc.data ? `/legal/${id}` : undefined });

  if (doc.status === 'loading') return <SkeletonPage />;
  if (notFound) return <StateView illustration="not_found" title={t('legalNotFoundTitle')} />;
  if (doc.status === 'error') return <ErrorState error={doc.error} onRetry={doc.reload} />;
  const d = doc.data;
  const langNames: Record<string, string> = { kk: 'Қазақша', ru: 'Русский', en: 'English' };

  return (
    <article className="page page--reading legal">
      <Link className="btn btn--text btn--small back-link" to={back}>
        ← {t('legalTitle')}
      </Link>
      <h1 className="page-title">{d.title}</h1>
      <p className="muted">{t('legalVersion', { version: d.version, date: date(d.effective_at) })}</p>
      <section className="callout">
        <h2 className="section__title">{t('legalSummary')}</h2>
        <p>{d.summary}</p>
      </section>
      <section className="section">
        <h2 className="section__title">{t('legalFullText')}</h2>
        <div className="legal__body">{d.body}</div>
      </section>
      <p className="muted small">{t('legalAuthoritative')}</p>
      <p className="muted small">{t('legalOperator', { name: d.operator.name, email: d.operator.contact_email })}</p>
      {d.translations.length > 1 && (
        <nav className="section" aria-label={t('legalOtherLanguages')}>
          <h2 className="section__title">{t('legalOtherLanguages')}</h2>
          <div className="chips">
            {d.translations
              .filter((tr) => tr.document_id !== d.document_id)
              .map((tr) => (
                <Link key={tr.document_id} className="filter-chip" to={path(`/legal/${tr.document_id}`)} hrefLang={tr.language}>
                  {langNames[tr.language] ?? tr.language}
                </Link>
              ))}
          </div>
        </nav>
      )}
    </article>
  );
}
