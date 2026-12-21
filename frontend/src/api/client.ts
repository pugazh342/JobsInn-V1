/**
 * Typed Fetch API client pointing to VITE_API_BASE_URL.
 * Automatically attaches `Authorization: Bearer <Firebase_ID_Token>` to every request
 * and retries once with a force-refreshed token on HTTP 401.
 */

import { auth } from '@/auth/firebase';

const RAW_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

export const API_BASE_URL = RAW_BASE_URL || 'http://localhost:4000';

export class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  skipAuth?: boolean;
}

function buildUrl(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${API_BASE_URL}${normalizedPath}`);

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

async function resolveBearerToken(forceRefresh = false): Promise<string | null> {
  const currentUser = auth?.currentUser;
  if (!currentUser) return null;
  return currentUser.getIdToken(forceRefresh);
}

async function parseResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    return response.json();
  }
  const text = await response.text();
  return text || undefined;
}

async function executeRequest<T>(
  path: string,
  options: RequestOptions,
  forceRefreshToken: boolean,
): Promise<T> {
  const { body, query, skipAuth = false, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders);

  if (body !== undefined && !(body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept', 'application/json');

  if (!skipAuth) {
    const token = await resolveBearerToken(forceRefreshToken);
    if (!token) {
      throw new ApiError(401, 'Authentication required. Please sign in again.');
    }
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(buildUrl(path, query), {
    ...rest,
    headers,
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  });

  if (response.status === 401 && !skipAuth && !forceRefreshToken && auth?.currentUser) {
    return executeRequest<T>(path, options, true);
  }

  const parsed = await parseResponseBody(response);

  if (!response.ok) {
    const payload =
      parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    const message =
      (typeof payload?.error === 'string' && payload.error) ||
      (typeof payload?.message === 'string' && payload.message) ||
      `Request failed with status ${response.status}`;
    throw new ApiError(response.status, message, payload?.details ?? parsed);
  }

  return parsed as T;
}

export const apiClient = {
  get<T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T> {
    return executeRequest<T>(path, { ...options, method: 'GET' }, false);
  },

  post<T>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return executeRequest<T>(path, { ...options, method: 'POST', body }, false);
  },

  put<T>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return executeRequest<T>(path, { ...options, method: 'PUT', body }, false);
  },

  patch<T>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return executeRequest<T>(path, { ...options, method: 'PATCH', body }, false);
  },

  delete<T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T> {
    return executeRequest<T>(path, { ...options, method: 'DELETE', body }, false);
  },
};
