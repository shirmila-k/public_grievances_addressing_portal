import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

function createLimiter(max: number, windowMs: number, message: string) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.isTest && process.env.ENABLE_RATE_LIMIT_TESTS !== 'true',
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message,
        },
      });
    },
  });
}

export const authGeneralLimiter = createLimiter(
  60,
  15 * 60 * 1000,
  'Too many authentication requests. Please wait a few minutes and try again.',
);

export const authCredentialsLimiter = createLimiter(
  10,
  15 * 60 * 1000,
  'Too many sign-in or registration attempts. Please try again in 15 minutes.',
);

export const passwordResetLimiter = createLimiter(
  5,
  15 * 60 * 1000,
  'Too many password reset requests. Please try again in 15 minutes.',
);

export const reportSubmissionLimiter = createLimiter(
  15,
  15 * 60 * 1000,
  'Too many report submissions in a short time. Please wait a few minutes and try again.',
);

export const evidenceAccessLimiter = createLimiter(
  60,
  15 * 60 * 1000,
  'Too many evidence access requests. Please wait a few minutes and try again.',
);

export const citizenReadLimiter = createLimiter(
  120,
  15 * 60 * 1000,
  'Too many requests. Please slow down and try again shortly.',
);

export const trackingLookupLimiter = createLimiter(
  20,
  15 * 60 * 1000,
  'Too many tracking lookup attempts. Please wait 15 minutes and try again.',
);
