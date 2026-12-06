import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { isApiError } from '../api/client';
import { api } from '../api/endpoints';
import type { DocumentVersion, LegalDocument, SmsCodeResponse } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Button, useToast } from '../components/ui';
import { useI18n } from '../i18n';
import { useCatalog } from '../lib/catalog';
import { useDocumentMeta } from '../lib/meta';
import { paths, safeNext } from '../lib/paths';
import { useRouter, useSearchParams } from '../lib/router';
import { useAsync } from '../lib/useAsync';

type Step =
  | { kind: 'phone' }
  | { kind: 'code'; phone: string; otp: SmsCodeResponse }
  | { kind: 'register'; registrationToken: string; expiresAt: string };

/** Web sign-in by SMS code and registration (BRQ-01 S3, S5; BRQ-12 S1 step 3, A14, A15). */
export function SignInPage() {
  const { t, lang } = useI18n();
  const { signedIn, signIn, expired } = useAuth();
  const { navigate } = useRouter();
  const search = useSearchParams();
  const catalog = useCatalog();
  const toast = useToast();
  const [step, setStep] = useState<Step>({ kind: 'phone' });

  const fallback = paths.feed(lang, catalog.defaultCity?.slug ?? 'almaty');
  const next = safeNext(search.get('next'), fallback);
  const handoff = search.get('handoff');
  const target = handoff ? `${next}${next.includes('?') ? '&' : '?'}handoff=${encodeURIComponent(handoff)}` : next;

  useDocumentMeta({ title: `${t.auth.title} — Kezin`, noindex: true, lang });

  // Already signed in (or just finished): go back to where the visitor came from.
  useEffect(() => {
    if (signedIn) navigate(target, { replace: true });
  }, [signedIn, navigate, target]);

  const finish = (tokens: Parameters<typeof signIn>[0], userId: string, restricted?: boolean) => {
    signIn(tokens, userId);
    if (restricted) toast(t.auth.restrictedText);
  };

  return (
    <div className="auth-card">
      {expired && step.kind === 'phone' && (
        <div className="notice notice--warning t-body-medium" role="status">
          {t.auth.sessionExpired}
        </div>
      )}
      {step.kind === 'phone' && <PhoneStep onSent={(phone, otp) => setStep({ kind: 'code', phone, otp })} />}
      {step.kind === 'code' && (
        <CodeStep
          phone={step.phone}
          otp={step.otp}
          onBack={() => setStep({ kind: 'phone' })}
          onResent={(otp) => setStep({ kind: 'code', phone: step.phone, otp })}
          onSignedIn={finish}
          onRegister={(registrationToken, expiresAt) => setStep({ kind: 'register', registrationToken, expiresAt })}
        />
      )}
      {step.kind === 'register' && (
        <RegisterStep
          registrationToken={step.registrationToken}
          onDone={(tokens, userId) => finish(tokens, userId)}
          onExpired={() => {
            toast(t.auth.regExpired);
            setStep({ kind: 'phone' });
          }}
        />
      )}
    </div>
  );
}

function formatPhone(digits: string): string {
  const d = digits.slice(0, 10);
  const parts = [d.slice(0, 3), d.slice(3, 6), d.slice(6, 8), d.slice(8, 10)].filter(Boolean);
  return parts.join(' ');
}

function errorText(error: unknown, fallback: string): string {
  if (isApiError(error)) {
    if (error.status === 0) return fallback;
    if (error.details?.field_errors?.length) return error.details.field_errors.map((f) => f.message).join(' ');
    if (error.message) return error.message;
  }
  return fallback;
}

function PhoneStep({ onSent }: { onSent: (phone: string, otp: SmsCodeResponse) => void }) {
  const { t } = useI18n();
  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (digits.length !== 10) {
      setError(t.auth.errorPhone);
      return;
    }
    setBusy(true);
    setError(null);
    const phone = `+7${digits}`;
    try {
      onSent(phone, await api.requestSmsCode(phone));
    } catch (err) {
      setError(errorText(err, t.errors.network));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="stack-24" onSubmit={submit} noValidate>
      <div className="stack-8">
        <h1 className="t-headline-medium">{t.auth.title}</h1>
        <p className="t-body-medium muted">{t.auth.subtitle}</p>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="phone">
          {t.auth.phone}
        </label>
        <div className="phone-field">
          <span className="phone-field__prefix">🇰🇿 +7</span>
          <input
            id="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="700 123 45 67"
            value={formatPhone(digits)}
            aria-invalid={!!error}
            aria-describedby="phone-hint"
            autoFocus
            onChange={(e) => {
              let v = e.target.value.replace(/\D/g, '');
              if (v.length > 10 && (v.startsWith('7') || v.startsWith('8'))) v = v.slice(1);
              setDigits(v.slice(0, 10));
              setError(null);
            }}
          />
        </div>
        {error ? (
          <p className="field__error" role="alert" id="phone-hint">
            {error}
          </p>
        ) : (
          <p className="field__hint" id="phone-hint">
            {t.auth.phoneHint}
          </p>
        )}
      </div>
      <Button type="submit" block loading={busy}>
        {t.auth.getCode}
      </Button>
    </form>
  );
}

function useCountdown(untilIso: string) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [untilIso]);
  return Math.max(0, Math.ceil((new Date(untilIso).getTime() - now) / 1000));
}

function CodeStep({
  phone,
  otp,
  onBack,
  onResent,
  onSignedIn,
  onRegister,
}: {
  phone: string;
  otp: SmsCodeResponse;
  onBack: () => void;
  onResent: (otp: SmsCodeResponse) => void;
  onSignedIn: (tokens: Parameters<ReturnType<typeof useAuth>['signIn']>[0], userId: string, restricted?: boolean) => void;
  onRegister: (token: string, expiresAt: string) => void;
}) {
  const { t } = useI18n();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const wait = useCountdown(otp.resend_available_at);
  const length = otp.code_length || 6;
  const submitted = useRef('');

  const verify = async (value: string) => {
    if (value.length !== length || submitted.current === value) return;
    submitted.current = value;
    setBusy(true);
    setError(null);
    try {
      const result = await api.verifySmsCode(otp.otp_request_id, value);
      if (result.outcome === 'signed_in') {
        onSignedIn(result.tokens, result.user_id, result.session_scope === 'account_restricted');
      } else {
        onRegister(result.registration_token, result.registration_expires_at);
      }
    } catch (err) {
      submitted.current = '';
      if (isApiError(err) && err.details?.attempts_left != null) {
        setError(err.message || t.auth.attemptsLeft(err.details.attempts_left));
      } else {
        setError(errorText(err, t.errors.network));
      }
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setResending(true);
    setError(null);
    try {
      onResent(await api.requestSmsCode(phone));
      setCode('');
    } catch (err) {
      setError(errorText(err, t.errors.network));
    } finally {
      setResending(false);
    }
  };

  const shownPhone = `+7 ${formatPhone(phone.slice(2))}`;

  return (
    <form
      className="stack-24"
      onSubmit={(e) => {
        e.preventDefault();
        verify(code);
      }}
      noValidate
    >
      <div className="stack-8">
        <h1 className="t-headline-medium">{t.auth.codeTitle}</h1>
        <p className="t-body-medium muted">{t.auth.codeSent(shownPhone)}</p>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="code">
          {t.auth.code}
        </label>
        <input
          id="code"
          className="field__control code-input"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={length}
          value={code}
          aria-invalid={!!error}
          autoFocus
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '').slice(0, length);
            setCode(v);
            setError(null);
            if (v.length === length) verify(v);
          }}
        />
        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}
      </div>
      <Button type="submit" block loading={busy} disabled={code.length !== length}>
        {t.auth.verify}
      </Button>
      <div className="row-8" style={{ justifyContent: 'space-between' }}>
        <Button variant="text" onClick={onBack}>
          {t.auth.changePhone}
        </Button>
        <Button variant="text" disabled={wait > 0} loading={resending} onClick={resend}>
          {wait > 0 ? t.auth.resendIn(wait) : t.auth.resend}
        </Button>
      </div>
    </form>
  );
}

function ageOn(dob: string, today: Date): number {
  const [y, m, d] = dob.split('-').map(Number);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Almaty', year: 'numeric', month: 'numeric', day: 'numeric' })
    .formatToParts(today)
    .reduce<Record<string, number>>((acc, p) => (p.type === 'literal' ? acc : { ...acc, [p.type]: Number(p.value) }), {});
  let age = parts.year - y;
  if (parts.month < m || (parts.month === m && parts.day < d)) age -= 1;
  return age;
}

const C1_TYPES = ['terms_of_service', 'privacy_policy', 'personal_data_consent'] as const;

function RegisterStep({
  registrationToken,
  onDone,
  onExpired,
}: {
  registrationToken: string;
  onDone: (tokens: Parameters<ReturnType<typeof useAuth>['signIn']>[0], userId: string) => void;
  onExpired: () => void;
}) {
  const { t, lang } = useI18n();
  const catalog = useCatalog();
  const docs = useAsync(() => api.legalDocuments(lang).then((r) => r.items), [lang]);
  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [cityId, setCityId] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [c1, setC1] = useState(false);
  const [c5, setC5] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!cityId && catalog.defaultCity) setCityId(catalog.defaultCity.id);
  }, [catalog.defaultCity, cityId]);

  const current = useMemo(() => {
    const map = new Map<string, LegalDocument>();
    (docs.data ?? [])
      .filter((d) => d.status === 'effective')
      .forEach((d) => map.set(d.document_type, d));
    return map;
  }, [docs.data]);

  const docLink = (type: string, label: string) => (
    <a href={`/${lang}/legal/${type}`} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 40) next.name = t.auth.errorName;
    if (!dob) next.dob = t.auth.errorDob;
    else if (ageOn(dob, new Date()) < 18) next.dob = t.auth.under18;
    if (!cityId) next.city = t.auth.errorCity;
    if (!c1) next.c1 = t.auth.errorConsent;
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;

    const documents: DocumentVersion[] = [];
    for (const type of C1_TYPES) {
      const d = current.get(type);
      if (d) documents.push({ document_type: type, version: d.version });
    }
    if (c5) {
      const d = current.get('consent_c5_marketing');
      if (d) documents.push({ document_type: 'consent_c5_marketing', version: d.version });
    }

    setBusy(true);
    try {
      const result = await api.register({
        registration_token: registrationToken,
        consents: { c1_granted: true, c5_granted: c5 && current.has('consent_c5_marketing'), documents },
        date_of_birth: dob,
        display_name: trimmed,
        interest_ids: interests,
        city_id: cityId,
      });
      onDone(result.tokens, result.user_id);
    } catch (err) {
      if (isApiError(err) && (err.code === 'REGISTRATION_TOKEN_INVALID' || err.status === 410)) {
        onExpired();
        return;
      }
      if (isApiError(err) && err.details?.field_errors?.length) {
        const fe: Record<string, string> = {};
        err.details.field_errors.forEach((f) => {
          if (f.field_name.includes('display_name')) fe.name = f.message;
          else if (f.field_name.includes('date_of_birth')) fe.dob = f.message;
          else if (f.field_name.includes('city')) fe.city = f.message;
          else fe.form = f.message;
        });
        setErrors(fe);
        if (fe.form) setFormError(fe.form);
      } else {
        setFormError(errorText(err, t.errors.generic));
      }
    } finally {
      setBusy(false);
    }
  };

  const maxDob = new Date().toISOString().slice(0, 10);

  return (
    <form className="stack-24" onSubmit={submit} noValidate>
      <div className="stack-8">
        <h1 className="t-headline-medium">{t.auth.regTitle}</h1>
        <p className="t-body-medium muted">{t.auth.regSubtitle}</p>
      </div>

      <div className="field">
        <label className="field__label" htmlFor="reg-name">
          {t.auth.name}
        </label>
        <input
          id="reg-name"
          className="field__control"
          value={name}
          maxLength={40}
          autoComplete="given-name"
          aria-invalid={!!errors.name}
          onChange={(e) => setName(e.target.value)}
        />
        <p className={errors.name ? 'field__error' : 'field__hint'}>{errors.name ?? t.auth.nameHint}</p>
      </div>

      <div className="field">
        <label className="field__label" htmlFor="reg-dob">
          {t.auth.dob}
        </label>
        <input
          id="reg-dob"
          type="date"
          className="field__control"
          value={dob}
          min="1900-01-01"
          max={maxDob}
          autoComplete="bday"
          aria-invalid={!!errors.dob}
          onChange={(e) => setDob(e.target.value)}
        />
        <p className={errors.dob ? 'field__error' : 'field__hint'}>{errors.dob ?? t.auth.dobHint}</p>
      </div>

      <div className="field">
        <label className="field__label" htmlFor="reg-city">
          {t.auth.city}
        </label>
        <select
          id="reg-city"
          className="field__control"
          value={cityId}
          aria-invalid={!!errors.city}
          onChange={(e) => setCityId(e.target.value)}
        >
          {catalog.cities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {errors.city && <p className="field__error">{errors.city}</p>}
      </div>

      {catalog.categories.length > 0 && (
        <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="field__label">{t.auth.interests}</legend>
          <p className="field__hint" style={{ marginBottom: 8 }}>
            {t.auth.interestsHint}
          </p>
          <div className="chip-row">
            {catalog.categories.map((c) => {
              const on = interests.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  className="chip"
                  aria-pressed={on}
                  onClick={() => setInterests((prev) => (on ? prev.filter((id) => id !== c.id) : [...prev, c.id]))}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="stack-12">
        <label className="checkbox">
          <input type="checkbox" checked={c1} onChange={(e) => setC1(e.target.checked)} aria-invalid={!!errors.c1} />
          <span>
            {t.auth.consentC1} {docLink('terms_of_service', t.docs.terms_of_service)},{' '}
            {docLink('privacy_policy', t.docs.privacy_policy)}, {docLink('personal_data_consent', t.docs.personal_data_consent)}
          </span>
        </label>
        {errors.c1 && <p className="field__error">{errors.c1}</p>}
        <label className="checkbox">
          <input type="checkbox" checked={c5} onChange={(e) => setC5(e.target.checked)} />
          <span>{t.auth.consentC5}</span>
        </label>
      </div>

      {formError && (
        <p className="field__error" role="alert">
          {formError}
        </p>
      )}
      <Button type="submit" block loading={busy}>
        {t.auth.createAccount}
      </Button>
    </form>
  );
}
