import type { ErrorEnvelope, RefreshResponse, Tokens } from './types';

/**
 * HTTP client for kezin-back.
 * - Adds Accept-Language, X-Client-Platform=web, X-App-Version and X-Client-Instance headers.
 * - Adds the user's Bearer token when signed in.
 * - On 401 refreshes the session once (single flight) and repeats the request.
 * - Errors are thrown as ApiError with the backend `details.error_code`.
 */

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
const APP_VERSION = '1.0.0';
const SESSION_KEY = 'kezin.session';
const INSTANCE_KEY = 'kezin.instance';

export class ApiError extends Error {
  status: number;
  code: string;
  details: ErrorEnvelope['details'] | null;

  constructor(status: number, code: string, message: string, details: ErrorEnvelope['details'] | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

// ---------- Session storage ----------

export type Session = { tokens: Tokens; userId: string };

let session: Session | null = loadSession();
const sessionListeners = new Set<(s: Session | null, reason?: 'expired') => void>();

function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Session;
    if (!parsed?.tokens?.refresh_token) return null;
    if (new Date(parsed.tokens.refresh_expires_at).getTime() < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getSession(): Session | null {
  return session;
}

export function setSession(next: Session | null, reason?: 'expired') {
  session = next;
  try {
    if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
  sessionListeners.forEach((listener) => listener(next, reason));
}

export function onSessionChange(listener: (s: Session | null, reason?: 'expired') => void) {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

// ---------- Headers ----------

let language = 'ru';
export function setApiLanguage(lang: string) {
  language = lang;
}

function clientInstance(): string {
  try {
    let id = localStorage.getItem(INSTANCE_KEY);
    if (!id) {
      id = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).replace(/[^a-zA-Z0-9]/g, '');
      id = id.slice(0, 32).padEnd(16, '0');
      localStorage.setItem(INSTANCE_KEY, id);
    }
    return id;
  } catch {
    return 'webanonymous00000';
  }
}

// ---------- Refresh ----------

let refreshing: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  const current = session;
  if (!current) return false;
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const response = await fetch(`${BASE_URL}/v1/auth/refresh`, {
          method: 'POST',
          headers: baseHeaders(true),
          body: JSON.stringify({ refresh_token: current.tokens.refresh_token }),
        });
        if (!response.ok) {
          setSession(null, 'expired');
          return false;
        }
        const data = (await response.json()) as RefreshResponse;
        setSession({ tokens: data.tokens, userId: current.userId });
        return true;
      } catch {
        return false;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

function baseHeaders(json: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': language,
    'X-Client-Platform': 'web',
    'X-App-Version': APP_VERSION,
    'X-Client-Instance': clientInstance(),
  };
  if (json) headers['Content-Type'] = 'application/json';
  return headers;
}

// ---------- Request ----------

export type Query = Record<string, string | number | boolean | null | undefined | (string | number)[]>;

export function buildQuery(query?: Query): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) value.forEach((v) => params.append(key, String(v)));
    else params.append(key, String(value));
  }
  const s = params.toString();
  return s ? `?${s}` : '';
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Query;
  body?: unknown;
  /** Send the Bearer token if signed in (default true). */
  auth?: boolean;
  signal?: AbortSignal;
};

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', query, body, auth = true, signal } = options;
  const url = `${BASE_URL}${path}${buildQuery(query)}`;

  const send = async (): Promise<Response> => {
    const headers = baseHeaders(body !== undefined);
    if (auth && session) headers.Authorization = `Bearer ${session.tokens.access_token}`;
    return fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  };

  let response: Response;
  try {
    response = await send();
    if (response.status === 401 && auth && session) {
      const refreshed = await refreshSession();
      // Refreshed: repeat with the new token. Session ended: repeat as a guest, so public
      // pages still open; signed-in endpoints then answer 401 and the page shows sign-in.
      if (refreshed || !session) response = await send();
    }
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') throw error;
    throw new ApiError(0, 'NETWORK_ERROR', 'Network error');
  }

  if (response.status === 204) return undefined as T;

  let data: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const envelope = data as Partial<ErrorEnvelope> | null;
    const details = envelope?.details ?? null;
    throw new ApiError(
      response.status,
      details?.error_code ?? `HTTP_${response.status}`,
      envelope?.message ?? response.statusText,
      details,
    );
  }
  return data as T;
}
