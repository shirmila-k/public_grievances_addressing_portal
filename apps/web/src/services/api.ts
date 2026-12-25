import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { ApiErrorResponse } from '@/types';
import { API_BASE_URL } from '@/utils/constants';

/**
 * Shared Axios client for communicating with the CivicSignal REST API (`/api/v1`).
 *
 * Security notes:
 * - Uses HttpOnly, SameSite=Lax session cookies (`withCredentials: true`).
 * - Never stores passwords or authentication tokens in `localStorage`.
 * - Automatically attaches the double-submit `X-CSRF-Token` header on mutating requests.
 */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  withCredentials: true,
});

const SAFE_METHODS = new Set(['get', 'head', 'options']);
let cachedCsrfToken: string | null = null;
let csrfPromise: Promise<string> | null = null;
let sessionExpiredHandler: ((message: string) => void) | null = null;

export function setSessionExpiredHandler(handler: ((message: string) => void) | null): void {
  sessionExpiredHandler = handler;
}

export function clearCachedCsrfToken(): void {
  cachedCsrfToken = null;
}

async function fetchCsrfToken(): Promise<string> {
  if (!csrfPromise) {
    csrfPromise = apiClient
      .get<{ data: { csrfToken: string } }>('/auth/csrf')
      .then((res) => {
        cachedCsrfToken = res.data.data.csrfToken;
        return cachedCsrfToken;
      })
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
}

apiClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  // Let the browser generate the multipart boundary automatically for FormData uploads
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    config.headers.delete('Content-Type');
  }
  const method = config.method?.toLowerCase() ?? 'get';
  if (!SAFE_METHODS.has(method) && !config.url?.includes('/auth/csrf')) {
    const token = cachedCsrfToken ?? (await fetchCsrfToken());
    config.headers.set('X-CSRF-Token', token);
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<Partial<ApiErrorResponse>>) => {
    const status = error.response?.status;
    const code = error.response?.data?.error?.code;
    const originalConfig = error.config as
      | (InternalAxiosRequestConfig & { _csrfRetried?: boolean })
      | undefined;

    // Refresh CSRF token once if cookie rotated or expired
    if (
      status === 403 &&
      code === 'CSRF_INVALID' &&
      originalConfig &&
      !originalConfig._csrfRetried
    ) {
      originalConfig._csrfRetried = true;
      cachedCsrfToken = null;
      const freshToken = await fetchCsrfToken();
      originalConfig.headers.set('X-CSRF-Token', freshToken);
      return apiClient.request(originalConfig);
    }

    // Notify AuthContext when an active session expires on a non-auth-form endpoint
    if (
      status === 401 &&
      (code === 'SESSION_EXPIRED' || code === 'ACCOUNT_DISABLED') &&
      !originalConfig?.url?.includes('/auth/login') &&
      !originalConfig?.url?.includes('/auth/register')
    ) {
      sessionExpiredHandler?.(
        error.response?.data?.error?.message ||
          'Your session has expired. Please sign in again.',
      );
    }

    return Promise.reject(error);
  },
);

/**
 * Converts unknown Axios errors into a safe, user-friendly message
 * without exposing stack traces or raw server details.
 */
export function getApiErrorMessage(error: unknown): string {
  if (error instanceof AxiosError) {
    const data = error.response?.data as Partial<ApiErrorResponse> | undefined;
    if (data?.error?.message) {
      return data.error.message;
    }
    if (error.code === 'ECONNABORTED') {
      return 'The request timed out. Please try again.';
    }
    if (!error.response) {
      return 'Unable to reach the server. Please make sure the API is running.';
    }
    return 'Something went wrong while processing your request.';
  }
  return 'An unexpected error occurred. Please try again.';
}

/**
 * Extracts field-level Zod validation errors returned by the backend.
 */
export function getApiFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof AxiosError)) return {};
  const data = error.response?.data as Partial<ApiErrorResponse> | undefined;
  const details = data?.error?.details;
  if (!Array.isArray(details)) return {};

  const map: Record<string, string> = {};
  for (const item of details) {
    if (item?.field && item?.message && !map[item.field]) {
      map[item.field] = item.message;
    }
  }
  return map;
}
