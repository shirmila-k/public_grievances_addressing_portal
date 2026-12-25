import { Router } from 'express';
import { verifyCsrf } from '../../middleware/csrf.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../departments/departments.schema.js';
import { createCasesController } from './cases.controller.js';
import {
  addCaseNoteSchema,
  assignCaseSchema,
  staffReportsQuerySchema,
  updateCaseStatusSchema,
} from './cases.schema.js';
import type { CasesService } from './cases.service.js';

export function createStaffDashboardRouter(service: CasesService): Router {
  const router = Router();
  const controller = createCasesController(service);

  router.get('/summary', (req, res, next) => {
    controller.getDashboardSummary(req, res).catch(next);
  });

  return router;
}

export function createCasesRouter(service: CasesService): Router {
  const router = Router();
  const controller = createCasesController(service);

  router.get('/', validateQuery(staffReportsQuerySchema), (req, res, next) => {
    controller.listReports(req, res).catch(next);
  });

  router.get('/:id', validateParams(idParamSchema), (req, res, next) => {
    controller.getReportDetail(req, res).catch(next);
  });

  router.patch(
    '/:id/status',
    verifyCsrf,
    validateParams(idParamSchema),
    validateBody(updateCaseStatusSchema),
    (req, res, next) => {
      controller.updateStatus(req, res).catch(next);
    },
  );

  router.patch(
    '/:id/assignment',
    verifyCsrf,
    validateParams(idParamSchema),
    validateBody(assignCaseSchema),
    (req, res, next) => {
      controller.assignCase(req, res).catch(next);
    },
  );

  router.post(
    '/:id/notes',
    verifyCsrf,
    validateParams(idParamSchema),
    validateBody(addCaseNoteSchema),
    (req, res, next) => {
      controller.addNote(req, res).catch(next);
    },
  );

  return router;
}
