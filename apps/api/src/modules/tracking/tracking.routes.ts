import { Router } from 'express';
import {
  type AuthenticatedRequest,
  createAuthenticateMiddleware,
} from '../../middleware/authenticate.js';
import { verifyCsrf } from '../../middleware/csrf.js';
import {
  citizenReadLimiter,
  trackingLookupLimiter,
} from '../../middleware/rate-limit.js';
import { validateBody } from '../../middleware/validate.js';
import type { AuthService } from '../auth/auth.service.js';
import { trackingLookupSchema, type TrackingLookupInput } from './tracking.schema.js';
import type { TrackingService } from './tracking.service.js';

export function createTrackingRouter(
  authService: AuthService,
  trackingService: TrackingService,
): Router {
  const router = Router();
  const authenticate = createAuthenticateMiddleware(authService);

  // Authenticated owner tracking view
  router.get(
    '/my/:publicReference',
    authenticate,
    citizenReadLimiter,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const publicReference = String(req.params.publicReference ?? '').toUpperCase();
        const tracking = await trackingService.getOwnerTrackingView({
          publicReference,
          reporterUserId: req.user!.id,
        });
        res.status(200).json({ data: { tracking } });
      } catch (error) {
        next(error);
      }
    },
  );

  // Regenerate a one-time high-entropy tracking token (owner only + CSRF)
  router.post(
    '/my/:publicReference/token',
    authenticate,
    verifyCsrf,
    trackingLookupLimiter,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const publicReference = String(req.params.publicReference ?? '').toUpperCase();
        const issued = await trackingService.regenerateTokenForOwner({
          publicReference,
          reporterUserId: req.user!.id,
        });
        res.status(200).json({
          data: {
            ...issued,
            notice:
              'Save this tracking token securely. It is shown only once and only its hash is stored.',
          },
        });
      } catch (error) {
        next(error);
      }
    },
  );

  // Rate-limited public tracking using high-entropy tracking token (returns limited safe data only)
  router.post(
    '/lookup',
    verifyCsrf,
    trackingLookupLimiter,
    validateBody(trackingLookupSchema),
    async (req, res, next) => {
      try {
        const input = req.body as TrackingLookupInput;
        const tracking = await trackingService.lookupByPublicToken(input);
        res.status(200).json({ data: { tracking } });
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
