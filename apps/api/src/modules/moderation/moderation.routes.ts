import { Router } from 'express';
import { requirePermission } from '../../middleware/authorize.js';
import { verifyCsrf } from '../../middleware/csrf.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import { idParamSchema } from '../departments/departments.schema.js';
import { createModerationController } from './moderation.controller.js';
import { moderateEvidenceSchema, moderateReportSchema } from './moderation.schema.js';
import type { ModerationService } from './moderation.service.js';

export function createModerationRouter(service: ModerationService): Router {
  const router = Router();
  const controller = createModerationController(service);

  router.get('/queue', requirePermission('moderation:read_queue'), (req, res, next) => {
    controller.getQueue(req, res).catch(next);
  });

  router.patch(
    '/reports/:id',
    requirePermission('moderation:review'),
    verifyCsrf,
    validateParams(idParamSchema),
    validateBody(moderateReportSchema),
    (req, res, next) => {
      controller.moderateReport(req, res).catch(next);
    },
  );

  router.patch(
    '/evidence/:id',
    requirePermission('moderation:review'),
    verifyCsrf,
    validateParams(idParamSchema),
    validateBody(moderateEvidenceSchema),
    (req, res, next) => {
      controller.moderateEvidence(req, res).catch(next);
    },
  );

  return router;
}
