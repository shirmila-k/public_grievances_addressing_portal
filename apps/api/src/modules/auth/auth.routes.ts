import { Router } from 'express';
import { verifyCsrf } from '../../middleware/csrf.js';
import {
  authCredentialsLimiter,
  authGeneralLimiter,
  passwordResetLimiter,
} from '../../middleware/rate-limit.js';
import { validateBody } from '../../middleware/validate.js';
import { createAuthController } from './auth.controller.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from './auth.schema.js';
import type { AuthService } from './auth.service.js';

export function createAuthRouter(authService: AuthService): Router {
  const router = Router();
  const controller = createAuthController(authService);

  router.use(authGeneralLimiter);

  // Issues double-submit CSRF token cookie
  router.get('/csrf', (req, res) => controller.getCsrf(req, res));

  // Authenticated current-user lookup & profile update
  router.get('/me', (req, res, next) => {
    controller.me(req, res).catch(next);
  });

  router.patch(
    '/me',
    verifyCsrf,
    validateBody(updateProfileSchema),
    (req, res, next) => {
      controller.updateMe(req, res).catch(next);
    },
  );

  // State-changing auth endpoints protected by CSRF verification & rate limits
  router.post(
    '/register',
    verifyCsrf,
    authCredentialsLimiter,
    validateBody(registerSchema),
    (req, res, next) => {
      controller.register(req, res).catch(next);
    },
  );

  router.post(
    '/login',
    verifyCsrf,
    authCredentialsLimiter,
    validateBody(loginSchema),
    (req, res, next) => {
      controller.login(req, res).catch(next);
    },
  );

  router.post('/logout', verifyCsrf, (req, res, next) => {
    controller.logout(req, res).catch(next);
  });

  router.post(
    '/forgot-password',
    verifyCsrf,
    passwordResetLimiter,
    validateBody(forgotPasswordSchema),
    (req, res, next) => {
      controller.forgotPassword(req, res).catch(next);
    },
  );

  router.post(
    '/reset-password',
    verifyCsrf,
    passwordResetLimiter,
    validateBody(resetPasswordSchema),
    (req, res, next) => {
      controller.resetPassword(req, res).catch(next);
    },
  );

  return router;
}
