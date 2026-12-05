// Sign-in and registration on the web (BRQ-01 S3–S5, S10; FR-013). URL: /{lang}/sign-in?next=/ru/...
// Same steps, limits and outcomes as the app, in a narrow content column; after sign-in the
// visitor returns to the same page and the pending action is offered again.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { getLegalDocuments, register, requestSmsCode, signInWithGoogle, verifySmsCode } from '../api/endpoints';
import type { DocumentRef, SmsVerifyResult, Tokens } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Dialog } from '../components/Dialog';
import { useHandoff } from '../components/Handoff';
import { Icon } from '../components/Icon';
import { LegalLinks } from '../components/LegalLinks';
import { StateView } from '../components/ui';
import { useI18n } from '../i18n';
import { useLimits } from '../lib/appConfig';
import { loadCatalogs } from '../lib/catalogs';
import { config } from '../lib/config';
import { useMeta, useQuery } from '../lib/hooks';
import { Link, navigate, useLocation } from '../lib/router';
import { markPrivatePage } from '../lib/ssr';

/** Only allow returning to a path on this site. */
function safeNext(next: string | null, fallback: string): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}

/** "7071234567" or "+7 707 123 45 67" → "+77071234567" */
function normalizePhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 10) digits = `7${digits}`;
  if (digits.length === 11 && digits.startsWith('8')) digits = `7${digits.slice(1)}`;
  return digits.length === 11 && digits.startsWith('7') ? `+${digits}` : null;
}

type Step = 'phone' | 'code' | 'register' | 'restricted';

export function SignInPage() {
  const { t, tp, path, time } = useI18n();
  const { signIn } = useAuth();
  const { search } = useLocation();
  const next = safeNext(search.get('next'), path(`/${config.defaultCity}`));
  const expired = search.get('expired') === '1';

  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [otpId, setOtpId] = useState('');
  const [registrationToken, setRegistrationToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // BRQ-01 R7: a new code can be requested 60 s later; A11: limit dialog with the exact retry time.
  const [resendAt, setResendAt] = useState<number>(0);
  const [now, setNow] = useState(() => Date.now());
  const [limitUntil, setLimitUntil] = useState<string | null>(null);

  useEffect(() => {
    if (step !== 'code') return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [step]);

  markPrivatePage();
  useMeta({ title: t('signInTitle'), noindex: true });

  const errorText = (e: unknown) => {
    if (!(e instanceof ApiError)) return t('errorText');
    if (e.status === 0) return t('errorOffline');
    if (e.status === 429) {
      const retry = typeof e.details.retry_at === 'string' ? e.details.retry_at : null;
      if (retry) {
        setLimitUntil(retry);
        return null;
      }
      return t('errorRateLimited');
    }
    if (e.status === 503) return t('codeDeliveryFailed');
    if (e.status === 410 || e.errorCode.includes('EXPIRED')) return t('codeExpired');
    if (e.errorCode.includes('INVALIDATED')) return t('codeNoAttempts');
    if (e.status === 400 || e.status === 404 || e.errorCode.includes('OTP')) {
      const left = e.details.attempts_left;
      if (typeof left === 'number') return left > 0 ? tp('codeWrongLeft', left) : t('codeNoAttempts');
      return t('codeWrong');
    }
    return t('errorText');
  };

  const requestCode = async (normalized: string) => {
    const res = await requestSmsCode(normalized);
    setOtpId(res.otp_request_id);
    setResendAt(new Date(res.resend_available_at).getTime());
    setNow(Date.now());
    setStep('code');
  };

  const resend = async () => {
    const normalized = normalizePhone(phone);
    if (!normalized) return;
    setBusy(true);
    setError(null);
    setCode('');
    try {
      await requestCode(normalized);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResult = (res: SmsVerifyResult) => {
    if (res.outcome === 'signed_in') {
      signIn(res.tokens);
      navigate(next, { replace: true });
    } else if (res.outcome === 'registration_required') {
      setRegistrationToken(res.registration_token);
      setStep('register');
    } else {
      setStep('restricted');
    }
  };

  const sendCode = async (e: FormEvent) => {
    e.preventDefault();
    const normalized = normalizePhone(phone);
    if (!normalized) {
      setError(t('phoneInvalid'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await requestCode(normalized);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      handleResult(await verifySmsCode(otpId, code.trim()));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (step === 'register') {
    return (
      <Registration
        token={registrationToken}
        onDone={(tokens) => {
          signIn(tokens);
          navigate(next, { replace: true });
        }}
        onRestart={() => {
          setStep('phone');
          setCode('');
        }}
      />
    );
  }
  if (step === 'restricted') return <RestrictedAccount />;

  return (
    <div className="auth__column">
      <div className="form-card">
        {step === 'code' && <Steps current={2} />}
        <h1 className="t-headline">{step === 'code' ? t('codeTitle2') : t('signInHeadline')}</h1>
        {expired && (
          <p className="notice" role="status">
            {t('sessionExpired')}
          </p>
        )}

        {step === 'phone' ? (
          <form onSubmit={sendCode} noValidate className="form">
            <p className="t-body-l muted">{t('signInSub')}</p>
            <label className="field">
              <span className="field__label">{t('phoneLabel')}</span>
              <input
                className="field__input"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+7 7__ ___ __ __"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={!!error}
                autoFocus
              />
              {error ? (
                <span className="field__error" role="alert">
                  {error}
                </span>
              ) : (
                <span className="field__helper">{t('phoneHelper')}</span>
              )}
            </label>
            <button type="submit" className="btn btn--primary btn--block" disabled={busy} aria-busy={busy}>
              {busy ? <span className="spinner spinner--small" aria-hidden="true" /> : t('getCode')}
            </button>
            {config.googleClientId && (
              <>
                <p className="or">{t('orDivider')}</p>
                <GoogleButton onResult={handleResult} onError={(e) => setError(errorText(e))} />
              </>
            )}
          </form>
        ) : (
          <form onSubmit={verify} noValidate className="form">
            <p className="t-body-l muted">
              {t('codeSentTo2', { phone: normalizePhone(phone) ?? phone })}{' '}
              <button
                type="button"
                className="link"
                style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}
                onClick={() => {
                  setStep('phone');
                  setCode('');
                  setError(null);
                }}
              >
                {t('changeNumber2')}
              </button>
            </p>
            <div className="field">
              <OtpInput value={code} onChange={setCode} invalid={!!error} label={t('codeLabel')} />
              {error ? (
                <span className="field__error" role="alert">
                  {error}
                </span>
              ) : (
                <span className="field__helper">{t('codeHelper')}</span>
              )}
            </div>
            <button type="submit" className="btn btn--primary btn--block" disabled={busy || code.length < 6} aria-busy={busy}>
              {busy ? <span className="spinner spinner--small" aria-hidden="true" /> : t('signInButton')}
            </button>
            {resendAt > now ? (
              <p className="resend">{t('resendIn', { time: (() => { const sec = Math.ceil((resendAt - now) / 1000); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; })() })}</p>
            ) : (
              <button type="button" className="btn btn--text btn--block" disabled={busy} onClick={resend}>
                {t('resendCode')}
              </button>
            )}
          </form>
        )}
        <LegalLinks />
      </div>
      {limitUntil && (
        <Dialog title={t('limitTitle')} onClose={() => setLimitUntil(null)}>
          <p className="dialog__text">{t('limitRetryAt', { time: time(limitUntil) })}</p>
          <div className="dialog__actions">
            <button type="button" className="btn btn--primary" onClick={() => setLimitUntil(null)}>
              {t('okButton')}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

/** Sign in with Google (BRQ-01 S4) via Google Identity Services. Shown only when VITE_GOOGLE_CLIENT_ID is set. */
function GoogleButton({ onResult, onError }: { onResult: (r: SmsVerifyResult) => void; onError: (e: unknown) => void }) {
  const { t, lang } = useI18n();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    type Gsi = {
      accounts: {
        id: {
          initialize: (o: { client_id: string; callback: (r: { credential: string }) => void }) => void;
          renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
        };
      };
    };
    const w = window as unknown as { google?: Gsi };
    const render = () => {
      if (!w.google || !box.current) return;
      w.google.accounts.id.initialize({
        client_id: config.googleClientId,
        callback: (r) => signInWithGoogle(r.credential).then(onResult, onError),
      });
      w.google.accounts.id.renderButton(box.current, { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: lang, width: 320 });
    };
    if (w.google) return render();
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = render;
    document.head.appendChild(script);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  return <div ref={box} className="google-button" aria-label={t('googleSignIn')} />;
}

function RestrictedAccount() {
  const { t } = useI18n();
  const handoff = useHandoff();
  return (
    <StateView illustration="blocked" title={t('registrationTitle')} text={t('registrationText')}>
      <button type="button" className="btn btn--primary" onClick={() => handoff({ reason: 'generic', appPath: 'account' })}>
        {t('handoffOpen')}
      </button>
    </StateView>
  );
}

// ---- registration (BRQ-01 S5): consents → date of birth → name, city and interests ----

function Registration({ token, onDone, onRestart }: { token: string; onDone: (tokens: Tokens) => void; onRestart: () => void }) {
  const { t, lang, path } = useI18n();
  const limits = useLimits();
  const [step, setStep] = useState(1);
  const [c1, setC1] = useState(false);
  const [c5, setC5] = useState(false);
  const [birth, setBirth] = useState('');
  const [name, setName] = useState('');
  const [cityId, setCityId] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [underAge, setUnderAge] = useState(false);

  const legal = useQuery(`legal:${lang}`, () => getLegalDocuments(lang));
  const catalogs = useQuery(`catalogs:${lang}:${config.defaultCity}`, () => loadCatalogs(lang, config.defaultCity));
  useEffect(() => {
    if (!cityId && catalogs.data) setCityId(catalogs.data.cities.find((c) => c.is_default)?.id ?? catalogs.data.cities[0]?.id ?? '');
  }, [catalogs.data, cityId]);

  if (underAge) {
    return <StateView illustration="age_restricted" title={t('regUnderAgeTitle')} text={t('regUnderAge', { age: limits.minimum_age_years })} />;
  }

  const docLink = (type: string, label: string) => (
    <Link key={type} to={path(`/legal?type=${type}`)} target="_blank" rel="noopener noreferrer">
      {label}
      <Icon name="open_in_new" size={16} />
    </Link>
  );

  const ageOf = (iso: string) => {
    const d = new Date(`${iso}T00:00:00`);
    const now = new Date();
    let age = now.getFullYear() - d.getFullYear();
    if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) age--;
    return age;
  };

  const next1 = () => {
    setError(null);
    setStep(2);
  };
  const next2 = () => {
    if (!birth) return setError(t('regBirthLabel'));
    if (ageOf(birth) < limits.minimum_age_years) return setUnderAge(true);
    setError(null);
    setStep(3);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < limits.display_name_min_length || trimmed.length > limits.display_name_max_length) {
      setError(t('regNameHelper', { min: limits.display_name_min_length, max: limits.display_name_max_length }));
      return;
    }
    const items = legal.data?.items ?? [];
    const ref = (type: string): DocumentRef[] => items.filter((d) => d.document_type === type).map((d) => ({ document_type: d.document_type, version: d.version }));
    const documents = [...ref('terms_of_service'), ...ref('privacy_policy'), ...ref('personal_data_consent'), ...(c5 ? ref('consent_c5_marketing') : [])];
    setBusy(true);
    setError(null);
    try {
      const r = await register({
        registration_token: token,
        consents: { c1_granted: c1, c5_granted: c5, documents },
        date_of_birth: birth,
        display_name: trimmed,
        interest_ids: interests,
        city_id: cityId,
        device: { platform: 'web', device_label: navigator.userAgent.slice(0, 60) },
      });
      onDone(r.tokens);
    } catch (err) {
      const code = err instanceof ApiError ? err.errorCode : '';
      const status = err instanceof ApiError ? err.status : -1;
      if (status === 410 || code.includes('TOKEN')) {
        setError(t('regErrorToken'));
        setTimeout(onRestart, 2500);
      } else if (code.includes('UNDER_AGE')) setUnderAge(true);
      else if (status === 409) setError(t('regErrorAlready'));
      else if (code.includes('DOCUMENT')) setError(t('regErrorDocuments'));
      else if (code.includes('CATALOG') || code.includes('CITY') || code.includes('INTEREST')) setError(t('regErrorCatalog'));
      else setError(status === 0 ? t('errorOffline') : t('errorText'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth__column">
      <div className="form-card">
        <Steps current={step} />
        <h1 className="t-headline">{step === 1 ? t('regConsentsTitle') : step === 2 ? t('regBirthHeadline') : t('regAboutTitle')}</h1>

        {step === 1 && (
          <div className="form">
            <p className="t-body-l muted">{t('regConsentsText')}</p>
            <div className="doc-links">
              {docLink('terms_of_service', t('docTerms'))}
              {docLink('privacy_policy', t('docPrivacy'))}
              {docLink('personal_data_consent', t('docPersonalData'))}
            </div>
            <label className="checkbox">
              <input type="checkbox" checked={c1} onChange={(e) => setC1(e.target.checked)} />
              <span className="checkbox__text">
                {t('regC1Short')}
                <span className="field__helper">{t('regRequired')}</span>
              </span>
            </label>
            <label className="checkbox">
              <input type="checkbox" checked={c5} onChange={(e) => setC5(e.target.checked)} />
              <span className="checkbox__text">
                {t('regC5Short')}
                <span className="field__helper">{t('regOptional')}</span>
              </span>
            </label>
            {error && (
              <p className="field__error" role="alert">
                {error}
              </p>
            )}
            {!c1 && <p className="field__helper">{t('regConsentRequired')}</p>}
            {/* BRQ-01 A13: Continue stays disabled until C1 is ticked */}
            <button type="button" className="btn btn--primary btn--block" disabled={!c1} onClick={next1}>
              {t('regContinue')}
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="form">
            <p className="t-body-l muted">{t('regBirthDescription', { age: limits.minimum_age_years })}</p>
            <label className="field">
              <span className="field__label">{t('regBirthLabel')}</span>
              <input className="field__input" type="date" value={birth} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setBirth(e.target.value)} />
            </label>
            {error && (
              <p className="field__error" role="alert">
                {error}
              </p>
            )}
            <div className="btn-row btn-row--equal">
              <button type="button" className="btn btn--text" onClick={() => setStep(1)}>
                {t('back')}
              </button>
              <button type="button" className="btn btn--primary" onClick={next2}>
                {t('regContinue')}
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <form className="form" onSubmit={submit} noValidate>
            <p className="t-body-l muted">{t('regAboutText')}</p>
            <label className="field">
              <span className="field__label">{t('regNameLabel')}</span>
              <input
                className="field__input"
                value={name}
                maxLength={limits.display_name_max_length}
                autoComplete="given-name"
                onChange={(e) => setName(e.target.value)}
              />
              <span className="field__helper">
                {t('regNameHelper', { min: limits.display_name_min_length, max: limits.display_name_max_length })}
              </span>
            </label>
            <label className="field">
              <span className="field__label">{t('regCity')}</span>
              <select className="select-pill" style={{ alignSelf: 'flex-start' }} value={cityId} onChange={(e) => setCityId(e.target.value)}>
                {catalogs.data?.cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="field-group">
              <legend className="field__label">{t('regInterests')}</legend>
              <p className="field__helper">{t('regInterestsDescription')}</p>
              <div className="chips">
                {catalogs.data?.categories.map((c) => {
                  const on = interests.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`filter-chip${on ? ' is-active' : ''}`}
                      aria-pressed={on}
                      onClick={() => setInterests((xs) => (on ? xs.filter((x) => x !== c.id) : [...xs, c.id]))}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            {error && (
              <p className="field__error" role="alert">
                {error}
              </p>
            )}
            <div className="btn-row btn-row--equal">
              <button type="button" className="btn btn--text" onClick={() => setStep(2)}>
                {t('back')}
              </button>
              <button type="submit" className="btn btn--primary" disabled={busy} aria-busy={busy}>
                {busy ? <span className="spinner spinner--small" aria-hidden="true" /> : t('regDone')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/** «Шаг N из 3» with a 3-segment progress bar (Figma 09 · BRQ-01 S10). */
function Steps({ current }: { current: number }) {
  const { t } = useI18n();
  return (
    <div className="steps">
      <p className="t-body-m muted">{t('regStep', { current, total: 3 })}</p>
      <div className="steps__bar" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <span key={i} className={i <= current ? 'is-done' : ''} />
        ))}
      </div>
    </div>
  );
}

/** Six code cells; paste and autofill fill all of them (autocomplete="one-time-code"). */
function OtpInput({ value, onChange, invalid, label }: { value: string; onChange: (v: string) => void; invalid: boolean; label: string }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const set = (raw: string, from: number) => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return;
    const chars = value.padEnd(6, ' ').split('');
    for (let i = 0; i < digits.length && from + i < 6; i++) chars[from + i] = digits[i];
    const next = chars.join('').replace(/\s+$/, '').replace(/ /g, '');
    onChange(next.slice(0, 6));
    refs.current[Math.min(5, from + digits.length)]?.focus();
  };
  return (
    <div className="otp" role="group" aria-label={label} aria-invalid={invalid}>
      {Array.from({ length: 6 }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`${label} ${i + 1}`}
          maxLength={i === 0 ? 6 : 1}
          value={value[i] ?? ''}
          autoFocus={i === 0}
          onChange={(e) => {
            if (e.target.value === '') {
              onChange(value.slice(0, i) + value.slice(i + 1));
              return;
            }
            set(e.target.value, i);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !value[i] && i > 0) {
              refs.current[i - 1]?.focus();
              onChange(value.slice(0, i - 1));
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            set(e.clipboardData.getData('text'), 0);
          }}
        />
      ))}
    </div>
  );
}
