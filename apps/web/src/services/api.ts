import axios, { AxiosError } from 'axios';
import type { ApiErrorResponse } from '@/types';
import { API_BASE_URL } from '@/utils/constants';

/**
 * Shared Axios client for communicating with the CivicSignal REST API (`/api/v1`).
 *
 * Authentication interceptors and token/session handling will be connected
 * in Phase 2 once the auth flow is implemented.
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
      return 'Unable to reach the server. Please check your connection.';
    }
    return 'Something went wrong while processing your request.';
  }
  return 'An unexpected error occurred. Please try again.';
}
