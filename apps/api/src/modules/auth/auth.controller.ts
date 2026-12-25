import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { issueCsrfToken } from '../../middleware/csrf.js';
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  UpdateProfileInput,
} from './auth.schema.js';
import type { AuthService } from './auth.service.js';

function setSessionCookie(
  res: Response,
  token: string,
  expiresAt: Date,
  rememberMe: boolean,
): void {
  res.cookie(env.SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/',
    ...(rememberMe ? { expires: expiresAt } : {}),
  });
}

function clearSessionCookie(res: Response): void {
  res.clearCookie(env.SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/',
  });
}

export function createAuthController(authService: AuthService) {
  return {
    getCsrf(req: Request, res: Response): void {
      const csrfToken = issueCsrfToken(req, res);
      res.status(200).json({ data: { csrfToken } });
    },

    async register(req: Request, res: Response): Promise<void> {
      const input = req.body as RegisterInput;
      const result = await authService.register(input);
      setSessionCookie(res, result.sessionToken, result.expiresAt, false);
      issueCsrfToken(req, res);
      res.status(201).json({
        data: {
          user: result.user,
          message: 'Account created successfully.',
        },
      });
    },

    async login(req: Request, res: Response): Promise<void> {
      const input = req.body as LoginInput;
      const result = await authService.login(input);
      setSessionCookie(res, result.sessionToken, result.expiresAt, result.rememberMe);
      issueCsrfToken(req, res);
      res.status(200).json({
        data: {
          user: result.user,
          message: 'Signed in successfully.',
        },
      });
    },

    async logout(req: Request, res: Response): Promise<void> {
      const rawToken = req.cookies?.[env.SESSION_COOKIE_NAME] as string | undefined;
      await authService.logout(rawToken);
      clearSessionCookie(res);
      res.status(200).json({
        data: {
          message: 'Signed out successfully.',
        },
      });
    },

    async me(req: Request, res: Response): Promise<void> {
      const rawToken = req.cookies?.[env.SESSION_COOKIE_NAME] as string | undefined;
      const { user } = await authService.getCurrentSession(rawToken);
      res.status(200).json({
        data: { user },
      });
    },

    async updateMe(req: Request, res: Response): Promise<void> {
      const rawToken = req.cookies?.[env.SESSION_COOKIE_NAME] as string | undefined;
      const input = req.body as UpdateProfileInput;
      const user = await authService.updateProfile(rawToken, input);
      res.status(200).json({
        data: {
          user,
          message: 'Profile updated successfully.',
        },
      });
    },

    async forgotPassword(req: Request, res: Response): Promise<void> {
      const input = req.body as ForgotPasswordInput;
      const result = await authService.requestPasswordReset(input);
      res.status(200).json({ data: result });
    },

    async resetPassword(req: Request, res: Response): Promise<void> {
      const input = req.body as ResetPasswordInput;
      const result = await authService.resetPassword(input);
      clearSessionCookie(res);
      res.status(200).json({ data: result });
    },
  };
}
