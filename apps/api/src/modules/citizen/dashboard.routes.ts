import { Router } from 'express';
import {
  type AuthenticatedRequest,
  createAuthenticateMiddleware,
} from '../../middleware/authenticate.js';
import { citizenReadLimiter } from '../../middleware/rate-limit.js';
import type { AuthService } from '../auth/auth.service.js';
import type { CitizenDashboardService } from './dashboard.service.js';

export function createCitizenRouter(
  authService: AuthService,
  dashboardService: CitizenDashboardService,
): Router {
  const router = Router();
  const authenticate = createAuthenticateMiddleware(authService);

  // Strictly scoped to the authenticated citizen (`req.user`).
  // Any query parameters like `?userId=` or `?email=` are intentionally ignored.
  router.get(
    '/dashboard',
    authenticate,
    citizenReadLimiter,
    (req: AuthenticatedRequest, res, next) => {
    const user = req.user!;
    dashboardService
      .getDashboardForCitizen({ userId: user.id, email: user.email })
      .then((dashboard) => {
        res.status(200).json({ data: dashboard });
      })
      .catch(next);
  });

  return router;
}
