import { Router } from 'express';
import {
  type AuthenticatedRequest,
  createAuthenticateMiddleware,
} from '../../middleware/authenticate.js';
import { verifyCsrf } from '../../middleware/csrf.js';
import { citizenReadLimiter } from '../../middleware/rate-limit.js';
import type { AuthService } from '../auth/auth.service.js';
import type { NotificationsService } from './notifications.service.js';

export function createNotificationsRouter(
  authService: AuthService,
  notificationsService: NotificationsService,
): Router {
  const router = Router();
  const authenticate = createAuthenticateMiddleware(authService);

  // Fetch notifications strictly for the authenticated citizen
  router.get(
    '/',
    authenticate,
    citizenReadLimiter,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const unreadOnly = req.query.filter === 'unread';
        const rawLimit = Number(req.query.limit);
        const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 50;

        const data = await notificationsService.listNotifications({
          userId: req.user!.id,
          unreadOnly,
          limit,
        });
        res.status(200).json({ data });
      } catch (error) {
        next(error);
      }
    },
  );

  // Fetch unread notification count strictly for the authenticated citizen
  router.get(
    '/unread-count',
    authenticate,
    citizenReadLimiter,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const unreadCount = await notificationsService.getUnreadCount(req.user!.id);
        res.status(200).json({ data: { unreadCount } });
      } catch (error) {
        next(error);
      }
    },
  );

  // Mark all unread notifications as read (authenticated citizen only + CSRF)
  router.patch(
    '/read-all',
    authenticate,
    verifyCsrf,
    citizenReadLimiter,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const result = await notificationsService.markAllAsRead(req.user!.id);
        res.status(200).json({
          data: {
            ...result,
            unreadCount: 0,
            message: 'All notifications marked as read.',
          },
        });
      } catch (error) {
        next(error);
      }
    },
  );

  // Mark a single notification as read (strict ownership check + CSRF)
  router.patch(
    '/:id/read',
    authenticate,
    verifyCsrf,
    citizenReadLimiter,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const notificationId = String(req.params.id ?? '');
        const notification = await notificationsService.markAsRead({
          notificationId,
          userId: req.user!.id,
        });
        const unreadCount = await notificationsService.getUnreadCount(req.user!.id);
        res.status(200).json({
          data: { notification, unreadCount },
        });
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
