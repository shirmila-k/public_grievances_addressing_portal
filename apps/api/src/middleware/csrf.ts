import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { generateSecureToken, safeEqual } from '../lib/crypto.js';
import { AppError } from '../lib/errors.js';

export const CSRF_HEADER_NAME = 'x-csrf-token';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function getCsrfCookieOptions() {
  return {
    httpOnly: false, // Readable by the same-origin web client for double-submit CSRF header
    sameSite: 'lax' as const,
    secure: env.cookieSecure,
    path: '/',
  };
}

/**
 * Issues a CSRF token cookie and returns the token value in JSON.
 */
export function issueCsrfToken(req: Request, res: Response): string {
  const existing = req.cookies?.[env.CSRF_COOKIE_NAME];
  const token = typeof existing === 'string' && existing.length >= 32
    ? existing
    : generateSecureToken(32);

  res.cookie(env.CSRF_COOKIE_NAME, token, getCsrfCookieOptions());
  return token;
}

/**
 * Verifies the double-submit CSRF token and Origin header on state-changing requests.
 */
export function verifyCsrf(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  // Check Origin header when supplied by browsers
  const origin = req.headers.origin;
  if (origin && origin !== env.WEB_ORIGIN) {
    next(new AppError(403, 'CSRF_INVALID_ORIGIN', 'Request origin is not permitted.'));
    return;
  }

  const cookieToken = req.cookies?.[env.CSRF_COOKIE_NAME];
  const headerToken = req.headers[CSRF_HEADER_NAME];

  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    cookieToken.length < 32 ||
    !safeEqual(cookieToken, headerToken)
  ) {
    next(
      new AppError(
        403,
        'CSRF_INVALID',
        'Invalid or missing security token. Please refresh and try again.',
      ),
    );
    return;
  }

  next();
}
