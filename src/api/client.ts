import { Platform } from 'react-native';

import { supabase } from '@/src/lib/supabase';

export class ApiError extends Error {
  status: number;
  /** The response was the website's HTML page, i.e. the API route itself is not deployed. */
  routeMissing: boolean;
  /** Machine code from a store JSON error, when the route sends one. */
  code?: string;
  /** Quote id returned with an email failure, so the same PDF can still be downloaded. */
  quoteId?: string;
  quoteToken?: string;
  /** Updated checkout quote returned on 409 quote_changed so the shopper can review the new total. */
  quote?: unknown;
  constructor(message: string, status: number, routeMissing = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.routeMissing = routeMissing;
  }
}

export function isRouteMissing(error: unknown): boolean {
  return error instanceof ApiError && error.routeMissing;
}

function configuredStoreUrl(): string {
  const url = process.env.EXPO_PUBLIC_API_URL ?? '';
  if (!url.trim()) {
    throw new ApiError('Store URL is not configured.', 0);
  }
  return url.replace(/\/$/, '');
}

function apiBase(): string {
  // Browser dev traffic goes through the Metro /api proxy. The store does not allow cross-origin calls.
  if (Platform.OS === 'web' && __DEV__) return '';
  return configuredStoreUrl();
}

function looksLikeHtml(text: string): boolean {
  const start = text.trimStart().slice(0, 32).toLowerCase();
  return start.startsWith('<!doctype') || start.startsWith('<html');
}

async function readJson<T>(response: Response, fallbackMessage: string): Promise<T> {
  const text = await response.text();
  if (!text) {
    if (!response.ok) {
      throw new ApiError(fallbackMessage, response.status);
    }
    return {} as T;
  }
  if (looksLikeHtml(text)) {
    throw new ApiError(fallbackMessage, response.status === 200 ? 502 : response.status || 502, response.status === 404);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError(fallbackMessage, response.status || 502);
  }
}

async function accessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

type FetchOptions = {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  /** true requires a signed-in token; 'optional' attaches the token when signed in and allows guests. */
  auth?: boolean | 'optional';
  fallbackMessage?: string;
  timeoutMs?: number;
  cache?: RequestCache;
  accept?: string;
};

async function rawFetch(path: string, options: FetchOptions, token: string | null): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: options.accept ?? 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.auth === true) {
    if (!token) {
      throw new ApiError('Please sign in.', 401);
    }
    headers.Authorization = `Bearer ${token}`;
  } else if (options.auth === 'optional' && token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? (options.method === 'POST' ? 45_000 : 25_000),
  );
  try {
    return await fetch(`${apiBase()}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
      cache: options.cache,
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(NETWORK_MESSAGE, 0);
  } finally {
    clearTimeout(timeout);
  }
}

export const NETWORK_MESSAGE = "Can't reach the store. Try again.";

export function isNetworkError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 0;
}

export async function apiFetch<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const fallback = options.fallbackMessage ?? "Can't load the shop";
  let token = options.auth ? await accessToken() : null;
  let response = await rawFetch(path, options, token);

  // A 401 from one store route must not end the session: Supabase clears it by itself
  // when the refresh token is truly invalid.
  if (options.auth === true && response.status === 401) {
    const { data, error } = await supabase.auth.refreshSession();
    if (error || !data.session) {
      throw new ApiError('Please sign in.', 401);
    }
    token = data.session.access_token;
    response = await rawFetch(path, options, token);
    if (response.status === 401) {
      throw new ApiError('Please sign in.', 401);
    }
  }

  const json = await readJson<T & { error?: string; code?: string; id?: string; token?: string; quote?: unknown }>(response, fallback);
  if (!response.ok) {
    const error = new ApiError(typeof json.error === 'string' && json.error ? json.error : fallback, response.status);
    if (typeof json.code === 'string') error.code = json.code;
    if (typeof json.id === 'string') error.quoteId = json.id;
    if (typeof json.token === 'string') error.quoteToken = json.token;
    if (json.quote && typeof json.quote === 'object') error.quote = json.quote;
    throw error;
  }
  return json as T;
}

/** POST that leaves the body unread so the caller can save a PDF or read an error. */
export function apiPost(path: string, body: unknown, accept: string): Promise<Response> {
  return rawFetch(path, { method: 'POST', body, cache: 'no-store', accept }, null);
}

/** Signed-in GET of a PDF (invoice, layby agreement). Returns the bytes and the server's filename. */
export async function apiGetPdf(path: string, fallbackMessage: string): Promise<{ bytes: Uint8Array; filename: string }> {
  const options: FetchOptions = { auth: true, cache: 'no-store', accept: 'application/pdf, application/json', timeoutMs: 60_000 };
  let response = await rawFetch(path, options, await accessToken());
  if (response.status === 401) {
    const { data, error } = await supabase.auth.refreshSession();
    if (error || !data.session) throw new ApiError('Please sign in.', 401);
    response = await rawFetch(path, options, data.session.access_token);
  }
  const type = response.headers.get('content-type') ?? '';
  if (!response.ok || !type.includes('application/pdf')) {
    const json = await readJson<{ error?: string }>(response, fallbackMessage).catch(() => ({}) as { error?: string });
    throw new ApiError(typeof json.error === 'string' && json.error ? json.error : fallbackMessage, response.status || 502);
  }
  const match = response.headers.get('content-disposition')?.match(/filename="([^"]+)"/);
  return { bytes: new Uint8Array(await response.arrayBuffer()), filename: match?.[1] ?? 'document.pdf' };
}

export function shopUrl(): string {
  return configuredStoreUrl();
}

export function isUnavailableStatus(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404 && !error.routeMissing;
}
