import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import type { AuthService } from '../modules/auth/auth.service.js';
import type { PublicUserDTO } from '../modules/auth/auth.types.js';

export interface AuthenticatedRequest extends Request {
  user?: PublicUserDTO;
  sessionId?: string;
}

/**
 * Reusable Express middleware to protect citizen-only endpoints in later phases.
 */
export function createAuthenticateMiddleware(authService: AuthService) {
  return async (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const rawToken = req.cookies?.[env.SESSION_COOKIE_NAME] as string | undefined;
      const { user, sessionId } = await authService.getCurrentSession(rawToken);
      req.user = user;
      req.sessionId = sessionId;
      next();
    } catch (error) {
      next(error);
    }
  };
}
