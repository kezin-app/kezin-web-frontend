// Guest complaint without sign-in (BRQ-11 A1, AC3; FR-013 guest complaint channel; Law 18-VIII art. 9, 11).
// Shows the contact e-mail and a web form. URL: /{lang}/complaint?event={eventId}
import { useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { getEvent, getReportCategories, sendGuestComplaint } from '../api/endpoints';
import { SkeletonPage } from '../components/Feedback';
import { Icon } from '../components/Icon';
import { ErrorState, StateView } from '../components/ui';
import { useI18n } from '../i18n';
import { useLimits } from '../lib/appConfig';
import { config } from '../lib/config';
import { useMeta, useQuery } from '../lib/hooks';
import { Link, useLocation } from '../lib/router';

export function ComplaintPage() {
  const { t, lang, date, path } = useI18n();
  const limits = useLimits();
  const { search } = useLocation();
  const eventId = search.get('event');
  const target: 'event' | 'platform' = eventId ? 'event' : 'platform';

  const categories = useQuery(`report-categories:${lang}:${target}`, () => getReportCategories(target));
  const event = useQuery(eventId ? `event:${lang}:${eventId}:g` : null, () => getEvent(eventId!));
  // The operator's contact e-mail (BRQ-14 R5), set in .env as VITE_CONTACT_EMAIL.
  const contactEmail = config.contactEmail;

  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('');
  const [comment, setComment] = useState('');
  const [offline, setOffline] = useState(false);
  const [offlineDate, setOfflineDate] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ case_number: string; due_at: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useMeta({ title: t('complaintTitle'), noindex: true });

  if (categories.status === 'loading') return <SkeletonPage />;
  if (categories.status === 'error') return <ErrorState error={categories.error} onRetry={categories.reload} />;

  const selected = categories.data.items.find((c) => c.code === category);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = t('complaintEmailInvalid');
    if (!category) next.category = t('complaintCategoryRequired');
    if (comment.trim().length < limits.report_description_min_length) next.comment = t('complaintTooShort', { min: limits.report_description_min_length });
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setFormError(null);
    try {
      const r = await sendGuestComplaint({
        email: email.trim(),
        target_type: target,
        event_id: eventId,
        category,
        description: comment.trim(),
        happened_offline: offline,
        offline_date: offline && offlineDate ? offlineDate : null,
      });
      setSent(r);
    } catch (err) {
      setFormError(err instanceof ApiError && err.status === 0 ? t('errorOffline') : t('complaintError'));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <StateView illustration="success" title={t('complaintSentTitle')} text={t('complaintSentBody', { email })}>
        <p className="muted">{t('complaintSentDetails', { number: sent.case_number, date: date(sent.due_at) })}</p>
        <Link className="btn btn--tonal" to={eventId ? path(`/e/${eventId}`) : path(`/${config.defaultCity}`)}>
          {t('back')}
        </Link>
      </StateView>
    );
  }

  const eventTitle = event.data && 'title' in event.data ? event.data.title : null;

  return (
    <div className="page page--form">
      <div className="card form-card">
        <h1 className="page-title">{t('complaintTitle')}</h1>
        <p className="muted">{eventTitle ? t('complaintSubjectEvent', { name: eventTitle }) : t('complaintSubjectPlatform')}</p>
        <p>{t('complaintIntro')}</p>
        <a className="btn btn--outline btn--block" href={`mailto:${contactEmail}`}>
          {t('complaintWrite', { email: contactEmail })}
        </a>

        <form onSubmit={submit} noValidate className="form">
          <fieldset className="field-group">
            <legend className="field__label">{t('complaintCategory')}</legend>
            <div className="radio-list">
              {categories.data.items.map((c) => (
                <label key={c.code} className="radio">
                  <input type="radio" name="category" value={c.code} checked={category === c.code} onChange={() => setCategory(c.code)} />
                  <span>{c.label}</span>
                </label>
              ))}
            </div>
            {errors.category && (
              <p className="field__error" role="alert">
                {errors.category}
              </p>
            )}
          </fieldset>

          {selected?.shows_emergency_hint && (
            <div className="notice notice--error" role="alert">
              <strong>{t('complaintEmergency')}</strong>
              <a className="btn btn--outline btn--small" href="tel:112">
                {t('complaintCall112')}
              </a>
            </div>
          )}

          <label className="field">
            <span className="field__label">{t('complaintComment')}</span>
            <textarea
              className="field__input field__input--area"
              value={comment}
              maxLength={limits.report_description_max_length}
              onChange={(e) => setComment(e.target.value)}
              aria-invalid={!!errors.comment}
              rows={5}
            />
            <span className="field__helper">
              {t('complaintCommentHelper', { min: limits.report_description_min_length, max: limits.report_description_max_length })} · {comment.trim().length}
            </span>
            {errors.comment && (
              <span className="field__error" role="alert">
                {errors.comment}
              </span>
            )}
          </label>

          <label className="checkbox">
            <input type="checkbox" checked={offline} onChange={(e) => setOffline(e.target.checked)} />
            <span>{t('complaintOffline')}</span>
          </label>
          {offline && (
            <label className="field">
              <span className="field__label">{t('complaintOfflineDate')}</span>
              <input className="field__input" type="date" value={offlineDate} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setOfflineDate(e.target.value)} />
            </label>
          )}

          <label className="field">
            <span className="field__label">{t('complaintEmailLabel')}</span>
            <input className="field__input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} />
            {errors.email && (
              <span className="field__error" role="alert">
                {errors.email}
              </span>
            )}
          </label>

          <p className="muted small">
            <Icon name="info" size={16} /> {t('complaintNote')}
          </p>
          {formError && (
            <p className="notice notice--error" role="alert">
              {formError}
            </p>
          )}
          <button type="submit" className="btn btn--primary btn--block" disabled={busy} aria-busy={busy}>
            {busy ? <span className="spinner spinner--small" aria-hidden="true" /> : t('complaintSubmit')}
          </button>
        </form>
      </div>
    </div>
  );
}
