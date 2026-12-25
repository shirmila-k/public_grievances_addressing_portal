import type { NextFunction, Request, Response } from 'express';
import { type ZodTypeAny, ZodError } from 'zod';
import { AppError } from '../lib/errors.js';

export function validateBody<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.issues.map((issue) => ({
          field: issue.path.join('.') || 'body',
          message: issue.message,
        }));
        next(new AppError(400, 'VALIDATION_ERROR', 'Please check the submitted fields.', details));
        return;
      }
      next(error);
    }
  };
}
