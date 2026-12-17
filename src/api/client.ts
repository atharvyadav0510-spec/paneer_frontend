import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { imageUrl, localImage } from './images';
import type { SyntheticEvent } from 'react';
import type { Tokens } from '../models/UserModel';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Never attach the Authorization header (e.g. login) */
    skipAuth?: boolean;
    _retried?: boolean;
  }
}

// ------------------------------------------------------------------- config
const env = import.meta.env;
const flag = (v: string | undefined) => (v ?? '').toLowerCase() === 'true';
const trim = (v: string | undefined) => (v ?? '').trim();

export const config = {
  apiBaseUrl: trim(env.VITE_API_BASE_URL).replace(/\/+$/, '') || 'http://127.0.0.1:10000',
  mediaBaseUrl: trim(env.VITE_MEDIA_BASE_URL),
  localAssetPrefix: trim(env.VITE_LOCAL_ASSET_PREFIX) || '/images/',
  mediaForceHttps: flag(env.VITE_MEDIA_FORCE_HTTPS),
  adminUrl: trim(env.VITE_ADMIN_URL) || '/admin',
  refreshPath: trim(env.VITE_REFRESH_PATH) || '/accounts/token/refresh/',
  whatsappMessage: trim(env.VITE_WHATSAPP_MESSAGE) || 'Hello Yadav Bandhu! I would like to order fresh paneer.',
  contact: {
    phone: trim(env.VITE_CONTACT_PHONE),
    whatsapp: trim(env.VITE_CONTACT_WHATSAPP),
    email: trim(env.VITE_CONTACT_EMAIL),
    address: trim(env.VITE_CONTACT_ADDRESS),
  },
};
/** wa.me link to the business number from .env with a ready Marathi message (null when no number is set) */
export const whatsappUrl = (message: string = config.whatsappMessage): string | null => {
  const digits = config.contact.whatsapp.replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : null;
};

export const hasContactInfo = Object.values(config.contact).some(Boolean);

// -------------------------------------------------------------------- errors
export class ApiError extends Error {
  status?: number;
  fieldErrors?: Record<string, string>;
  constructor(message: string, status?: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const firstText = (v: unknown): string | undefined => {
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return firstText(v[0]);
  return undefined;
};

/** Handles {message}, {detail}, {errors:{field:[..]}} and DRF-style {field:[..]} bodies. */
const parseErrorBody = (data: unknown): { message?: string; fields?: Record<string, string> } => {
  if (!data || typeof data !== 'object') return {};
  const body = data as Record<string, unknown>;
  const source = (body.errors && typeof body.errors === 'object' ? body.errors : body) as Record<string, unknown>;
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(source)) {
    if (k === 'message' || k === 'status' || k === 'detail') continue;
    const text = firstText(v);
    if (text) fields[k] = text;
  }
  const message = firstText(body.message) ?? firstText(body.detail) ?? Object.values(fields)[0];
  return { message, fields: Object.keys(fields).length ? fields : undefined };
};

const toApiError = (error: unknown): ApiError => {
  if (error instanceof ApiError) return error;
  if (axios.isAxiosError(error)) {
    if (!error.response) return new ApiError('Could not reach the server. Check your connection and try again.');
    const { status, data } = error.response;
    const { message, fields } = parseErrorBody(data);
    const fallback =
      status === 401 ? 'Please sign in again.' :
      status === 403 ? 'You do not have permission for this action.' :
      status >= 500 ? 'The server encountered an error. Please try again later.' :
      'Could not complete the request.';
    return new ApiError(message || fallback, status, fields);
  }
  return new ApiError(error instanceof Error ? error.message : 'Something went wrong. Please try again.');
};

// -------------------------------------------------------------------- tokens
const ACCESS_KEY = 'yb_access';
const REFRESH_KEY = 'yb_refresh';
export const SESSION_EXPIRED_EVENT = 'yb:session-expired';

const safe = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* storage unavailable */ } },
};

export const tokenStorage = {
  getAccess: () => safe.get(ACCESS_KEY),
  getRefresh: () => safe.get(REFRESH_KEY),
  hasSession: () => Boolean(safe.get(ACCESS_KEY) || safe.get(REFRESH_KEY)),
  set: (t: Tokens) => { safe.set(ACCESS_KEY, t.access); safe.set(REFRESH_KEY, t.refresh); },
  setAccess: (access: string) => safe.set(ACCESS_KEY, access),
  clear: () => { safe.del(ACCESS_KEY); safe.del(REFRESH_KEY); },
};

/** Reads `exp` from a JWT without verifying it (the server verifies). */
const isExpired = (jwt: string, skewSeconds = 15): boolean => {
  try {
    const payload = JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: number };
    return typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now() + skewSeconds * 1000;
  } catch {
    return false;
  }
};

let refreshing: Promise<string | null> | null = null;

/** Renews the access token once at a time. Returns null (and ends the session) when it fails. */
const refreshAccess = (): Promise<string | null> => {
  const refresh = tokenStorage.getRefresh();
  if (!refresh || isExpired(refresh, 0)) return Promise.resolve(endSession());
  refreshing ??= axios
    .post(config.apiBaseUrl + config.refreshPath, { refresh })
    .then((res) => {
      const d = res.data as { access?: string; tokens?: { access?: string } };
      const access = d.access ?? d.tokens?.access;
      if (!access) return endSession();
      tokenStorage.setAccess(access);
      return access;
    })
    .catch(() => endSession())
    .finally(() => { refreshing = null; });
  return refreshing;
};

const endSession = (): null => {
  tokenStorage.clear();
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  return null;
};

// -------------------------------------------------------------- axios client
const api = axios.create({
  baseURL: config.apiBaseUrl,
  timeout: 20_000,
  headers: { 'Content-Type': 'application/json' },
});

// Guests send no Authorization header. An expired token is renewed first (or dropped),
// so a stale login can never block a guest order.
api.interceptors.request.use(async (req: InternalAxiosRequestConfig) => {
  if (req.skipAuth) return req;
  let token = tokenStorage.getAccess();
  if (token && isExpired(token)) token = await refreshAccess();
  if (token) req.headers.Authorization = `Bearer ${token}`;
  return req;
});

// If the server still answers 401 to an authenticated call, drop the session and retry once as a guest.
api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const original = error.config;
  if (error.response?.status === 401 && original && !original._retried && !original.skipAuth && original.headers?.Authorization) {
    endSession();
    original._retried = true;
    original.skipAuth = true;
    delete original.headers.Authorization;
    return api(original);
  }
  return Promise.reject(error);
});

/** Every endpoint function goes through this: unified error type. */
export async function request<T>(call: (client: typeof api) => Promise<{ data: T }>): Promise<T> {
  try {
    return (await call(api)).data;
  } catch (error) {
    throw toApiError(error);
  }
}

// ---------------------------------------------------------------- media URLs
export const PLACEHOLDER_IMAGE = imageUrl('products/paneer-board');

const ABSOLUTE = /^https?:\/\//i;
const BARE_HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?\//i; // cdn.site.com/a.jpg
const LOCAL_HOSTS = new Set(['0.0.0.0', 'localhost', '127.0.0.1', '[::1]']);

const mediaBase = (): string => {
  let base = config.mediaBaseUrl || config.apiBaseUrl;
  if (!ABSOLUTE.test(base)) base = `https://${base.replace(/^\/+/, '')}`;
  return base.replace(/\/+$/, '');
};

/**
 * Makes any image value from the API usable:
 *  - empty                              → placeholder
 *  - data: / blob:                      → as is
 *  - //cdn.x.com/a.jpg, cdn.x.com/a.jpg → https:// added
 *  - http://0.0.0.0:10000/media/a.jpg   → re-based on the media URL (local/dev hosts never reach a browser)
 *  - http://other.com/a.jpg             → as is (https if VITE_MEDIA_FORCE_HTTPS=true)
 *  - https://…                          → as is
 *  - /images/…                          → local file in /public
 *  - /media/a.jpg, media/a.jpg          → media URL + path
 */
export function resolveMediaUrl(value?: string | null): string {
  const src = (value ?? '').trim();
  if (!src) return PLACEHOLDER_IMAGE;
  if (/^(data|blob):/i.test(src)) return src;
  if (src.startsWith('//')) return `https:${src}`;

  if (ABSOLUTE.test(src)) {
    try {
      const url = new URL(src);
      if (url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname)) return mediaBase() + url.pathname + url.search;
      if (url.protocol === 'http:' && config.mediaForceHttps) url.protocol = 'https:';
      return url.toString();
    } catch {
      return src;
    }
  }
  if (src.startsWith(config.localAssetPrefix)) return localImage(src);
  if (BARE_HOST.test(src)) return `https://${src}`;
  return `${mediaBase()}/${src.replace(/^\.?\/+/, '')}`;
}

/** <img onError={onImageError}> → shows the placeholder instead of a broken icon */
export const onImageError = (e: SyntheticEvent<HTMLImageElement>) => {
  const img = e.currentTarget;
  if (img.dataset.fallback) return;
  img.dataset.fallback = '1';
  img.src = PLACEHOLDER_IMAGE;
};

export default api;
