import { Router } from 'express';
import { requireGlobalAdmin } from '../../middleware/authorize.js';
import { validateQuery } from '../../middleware/validate.js';
import { createAuditController } from './audit.controller.js';
import { auditLogQuerySchema } from './audit.schema.js';
import type { AuditService } from './audit.service.js';

export function createAdminAuditRouter(auditService: AuditService): Router {
  const router = Router();
  const controller = createAuditController(auditService);

  router.get(
    '/',
    requireGlobalAdmin,
    validateQuery(auditLogQuerySchema),
    (req, res, next) => {
      controller.listLogs(req, res).catch(next);
    },
  );

  return router;
}
