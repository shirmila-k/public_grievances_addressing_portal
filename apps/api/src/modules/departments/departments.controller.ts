import type { Response } from 'express';
import type { StaffAuthenticatedRequest } from '../../middleware/authorize.js';
import type {
  AssignStaffRoleInput,
  CreateCategoryInput,
  CreateDepartmentInput,
  RevokeStaffRoleInput,
  UpdateCategoryInput,
  UpdateDepartmentInput,
} from './departments.schema.js';
import type { DepartmentsService } from './departments.service.js';

export function createDepartmentsController(service: DepartmentsService) {
  return {
    async listActiveDepartments(_req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const departments = await service.listDepartments(false);
      res.status(200).json({ data: { departments } });
    },

    async listAllDepartments(_req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const departments = await service.listDepartments(true);
      res.status(200).json({ data: { departments } });
    },

    async createDepartment(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const input = req.body as CreateDepartmentInput;
      const department = await service.createDepartment(req.staff!.userId, input);
      res.status(201).json({ data: { department } });
    },

    async updateDepartment(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const input = req.body as UpdateDepartmentInput;
      const department = await service.updateDepartment(
        req.staff!.userId,
        String(req.params.id),
        input,
      );
      res.status(200).json({ data: { department } });
    },

    async listActiveCategories(_req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const categories = await service.listCategories(false);
      res.status(200).json({ data: { categories } });
    },

    async listAllCategories(_req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const categories = await service.listCategories(true);
      res.status(200).json({ data: { categories } });
    },

    async createCategory(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const input = req.body as CreateCategoryInput;
      const category = await service.createCategory(req.staff!.userId, input);
      res.status(201).json({ data: { category } });
    },

    async updateCategory(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const input = req.body as UpdateCategoryInput;
      const category = await service.updateCategory(
        req.staff!.userId,
        String(req.params.id),
        input,
      );
      res.status(200).json({ data: { category } });
    },

    async listRoleAssignments(_req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const roleAssignments = await service.listRoleAssignments();
      res.status(200).json({ data: { roleAssignments } });
    },

    async assignStaffRole(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const input = req.body as AssignStaffRoleInput;
      const roleAssignment = await service.assignStaffRole(req.staff!.userId, input);
      res.status(201).json({ data: { roleAssignment } });
    },

    async revokeStaffRole(req: StaffAuthenticatedRequest, res: Response): Promise<void> {
      const input = req.body as RevokeStaffRoleInput;
      await service.revokeStaffRole(req.staff!.userId, String(req.params.id), input.reason);
      res.status(200).json({ data: { message: 'Staff role assignment revoked.' } });
    },
  };
}
