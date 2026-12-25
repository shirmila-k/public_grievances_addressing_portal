import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, 'NOT_FOUND', 'The requested resource was not found.'));
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  // Handle malformed JSON payloads safely
  if (
    err instanceof SyntaxError &&
    typeof (err as { status?: number }).status === 'number' &&
    (err as { status?: number }).status === 400
  ) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'The request body contains invalid JSON.',
      },
    });
    return;
  }

  // Log error safely with PII redaction without exposing secrets or stack traces to clients
  logger.error('Unhandled API error', {
    message: err instanceof Error ? err.message : 'Unknown error',
    name: err instanceof Error ? err.name : 'UnknownError',
  });

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Something went wrong on the server. Please try again later.',
    },
  });
}
