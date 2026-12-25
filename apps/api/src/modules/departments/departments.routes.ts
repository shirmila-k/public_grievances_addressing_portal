import { Router } from 'express';
import { requireGlobalAdmin } from '../../middleware/authorize.js';
import { verifyCsrf } from '../../middleware/csrf.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import { createDepartmentsController } from './departments.controller.js';
import {
  assignStaffRoleSchema,
  createCategorySchema,
  createDepartmentSchema,
  idParamSchema,
  revokeStaffRoleSchema,
  updateCategorySchema,
  updateDepartmentSchema,
} from './departments.schema.js';
import type { DepartmentsService } from './departments.service.js';

export function createStaffReferenceRouter(service: DepartmentsService): Router {
  const router = Router();
  const controller = createDepartmentsController(service);

  router.get('/departments', (req, res, next) => {
    controller.listActiveDepartments(req, res).catch(next);
  });

  router.get('/categories', (req, res, next) => {
    controller.listActiveCategories(req, res).catch(next);
  });

  return router;
}

export function createAdminDepartmentsRouter(service: DepartmentsService): Router {
  const router = Router();
  const controller = createDepartmentsController(service);

  router.use(requireGlobalAdmin);

  // Departments
  router.get('/departments', (req, res, next) => {
    controller.listAllDepartments(req, res).catch(next);
  });
  router.post(
    '/departments',
    verifyCsrf,
    validateBody(createDepartmentSchema),
    (req, res, next) => {
      controller.createDepartment(req, res).catch(next);
    },
  );
  router.patch(
    '/departments/:id',
    verifyCsrf,
    validateParams(idParamSchema),
    validateBody(updateDepartmentSchema),
    (req, res, next) => {
      controller.updateDepartment(req, res).catch(next);
    },
  );

  // Categories
  router.get('/categories', (req, res, next) => {
    controller.listAllCategories(req, res).catch(next);
  });
  router.post(
    '/categories',
    verifyCsrf,
    validateBody(createCategorySchema),
    (req, res, next) => {
      controller.createCategory(req, res).catch(next);
    },
  );
  router.patch(
    '/categories/:id',
    verifyCsrf,
    validateParams(idParamSchema),
    validateBody(updateCategorySchema),
    (req, res, next) => {
      controller.updateCategory(req, res).catch(next);
    },
  );

  // Staff role & department assignments
  router.get('/staff-roles', (req, res, next) => {
    controller.listRoleAssignments(req, res).catch(next);
  });
  router.post(
    '/staff-roles',
    verifyCsrf,
    validateBody(assignStaffRoleSchema),
    (req, res, next) => {
      controller.assignStaffRole(req, res).catch(next);
    },
  );
  router.delete(
    '/staff-roles/:id',
    verifyCsrf,
    validateParams(idParamSchema),
    validateBody(revokeStaffRoleSchema),
    (req, res, next) => {
      controller.revokeStaffRole(req, res).catch(next);
    },
  );

  return router;
}
