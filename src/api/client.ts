// Small HTTP client for kezin-back.
// - adds Accept-Language, X-Client-Platform: web and the Bearer token;
// - refreshes the access token once on 401 (POST /v1/auth/refresh);
// - in mock mode answers from src/api/mock.ts instead of the network.
import { config } from '../lib/config';
import type { ApiErrorBody, Lang, Tokens } from './types';
import { mockFetch } from './mock';

export class ApiError extends Error {
  status: number;
  errorCode: string;
  /** Extra fields of the error envelope: attempts_left, retry_at, offer… */
  details: Record<string, unknown>;
  constructor(status: number, message: string, errorCode = 'UNKNOWN', details: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.errorCode = errorCode;
    this.details = details;
  }
}

type Query = Record<string, string | number | boolean | string[] | undefined | null>;

interface RequestOptions {
  query?: Query;
  body?: unknown;
  /** Send the token if there is one (default true). */
  auth?: boolean;
}

// ---- session (tokens) ----------------------------------------------------

const SESSION_KEY = 'kezin.session';
let session: Tokens | null = readSession();
const listeners = new Set<(signedIn: boolean) => void>();

function readSession(): Tokens | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}

export function getSession(): Tokens | null {
  return session;
}

export function setSession(tokens: Tokens | null): void {
  session = tokens;
  if (typeof window === 'undefined') return;
  try {
    if (tokens) localStorage.setItem(SESSION_KEY, JSON.stringify(tokens));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage can be unavailable (private mode); the session then lives in memory */
  }
  listeners.forEach((fn) => fn(tokens !== null));
}

const expiredListeners = new Set<() => void>();
/** Called when the session could not be refreshed (BRQ-01 A18, Figma 13 C4). */
export function onSessionExpired(fn: () => void): () => void {
  expiredListeners.add(fn);
  return () => expiredListeners.delete(fn);
}

export function onSessionChange(fn: (signedIn: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// ---- server -------------------------------------------------------------

/** Full backend address used while rendering on the server, e.g. http://localhost:8000 */
let serverApiBase = '';
export function setServerApiBase(base: string): void {
  serverApiBase = base.replace(/\/+$/, '');
}

// ---- language ------------------------------------------------------------

let currentLang: Lang = 'ru';
export function setApiLanguage(lang: Lang): void {
  currentLang = lang;
}

// ---- requests ------------------------------------------------------------

function buildUrl(path: string, query?: Query): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) value.forEach((v) => params.append(key, v));
    else params.append(key, String(value));
  }
  const qs = params.toString();
  const base = typeof window === 'undefined' ? serverApiBase : config.apiBaseUrl;
  return `${base}${path}${qs ? `?${qs}` : ''}`;
}

async function send(method: string, path: string, opts: RequestOptions, token: string | null) {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': currentLang,
    'X-Client-Platform': 'web',
  };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  if (config.useMocks) {
    return mockFetch(method, path, opts.query ?? {}, opts.body, token, currentLang);
  }

  const res = await fetch(buildUrl(path, opts.query), {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

let refreshing: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const current = session;
  if (!current) return false;
  refreshing ??= (async () => {
    try {
      const { status, json } = await send('POST', '/v1/auth/refresh', { body: { refresh_token: current.refresh_token } }, null);
      if (status === 200 && json && typeof json === 'object' && 'tokens' in json) {
        setSession((json as { tokens: Tokens }).tokens);
        return true;
      }
    } catch {
      /* network error: treat as failed refresh */
    }
    setSession(null);
    expiredListeners.forEach((fn) => fn());
    return false;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function api<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
  const useAuth = opts.auth !== false;
  let token = useAuth ? session?.access_token ?? null : null;

  let result;
  try {
    result = await send(method, path, opts, token);
  } catch {
    throw new ApiError(0, 'network');
  }

  if (result.status === 401 && token) {
    const ok = await refreshTokens();
    if (ok) {
      token = session?.access_token ?? null;
      result = await send(method, path, opts, token);
    }
  }

  if (result.status >= 200 && result.status < 300) return result.json as T;

  const body = result.json as ApiErrorBody | null;
  throw new ApiError(result.status, body?.message ?? `HTTP ${result.status}`, body?.details?.error_code, (body?.details ?? {}) as Record<string, unknown>);
}
