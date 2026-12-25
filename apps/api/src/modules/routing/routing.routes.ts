import { Router } from 'express';
import { requireGlobalAdmin } from '../../middleware/authorize.js';
import { verifyCsrf } from '../../middleware/csrf.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import { idParamSchema } from '../departments/departments.schema.js';
import { createRoutingController } from './routing.controller.js';
import { createRoutingRuleSchema, updateRoutingRuleSchema } from './routing.schema.js';
import type { RoutingService } from './routing.service.js';

export function createAdminRoutingRouter(service: RoutingService): Router {
  const router = Router();
  const controller = createRoutingController(service);

  router.use(requireGlobalAdmin);

  router.get('/', (req, res, next) => {
    controller.listRules(req, res).catch(next);
  });
  router.post(
    '/',
    verifyCsrf,
    validateBody(createRoutingRuleSchema),
    (req, res, next) => {
      controller.createRule(req, res).catch(next);
    },
  );
  router.patch(
    '/:id',
    verifyCsrf,
    validateParams(idParamSchema),
    validateBody(updateRoutingRuleSchema),
    (req, res, next) => {
      controller.updateRule(req, res).catch(next);
    },
  );

  return router;
}
