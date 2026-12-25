import { Router } from 'express';
import { requireGlobalAdmin } from '../../middleware/authorize.js';
import { validateQuery } from '../../middleware/validate.js';
import { createAnalyticsController } from './analytics.controller.js';
import { analyticsSummaryQuerySchema } from './analytics.schema.js';
import type { AnalyticsService } from './analytics.service.js';

export function createAdminAnalyticsRouter(service: AnalyticsService): Router {
  const router = Router();
  const controller = createAnalyticsController(service);

  router.get(
    '/summary',
    requireGlobalAdmin,
    validateQuery(analyticsSummaryQuerySchema),
    (req, res, next) => {
      controller.getSummary(req, res).catch(next);
    },
  );

  return router;
}
