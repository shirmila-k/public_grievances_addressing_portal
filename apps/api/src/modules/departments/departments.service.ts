import { AppError } from '../../lib/errors.js';
import type { AuditService } from '../audit/audit.service.js';
import type { DepartmentsRepository } from './departments.repository.js';
import type {
  AssignStaffRoleInput,
  CreateCategoryInput,
  CreateDepartmentInput,
  UpdateCategoryInput,
  UpdateDepartmentInput,
} from './departments.schema.js';
import {
  type CategoryDTO,
  type DepartmentDTO,
  type StaffRoleAssignmentDTO,
  toCategoryDTO,
  toDepartmentDTO,
  toStaffRoleAssignmentDTO,
} from './departments.types.js';

export class DepartmentsService {
  private readonly repo: DepartmentsRepository;
  private readonly auditService: AuditService;

  constructor(repo: DepartmentsRepository, auditService: AuditService) {
    this.repo = repo;
    this.auditService = auditService;
  }

  async listDepartments(includeInactive: boolean): Promise<DepartmentDTO[]> {
    const rows = await this.repo.listDepartments(includeInactive);
    return rows.map(toDepartmentDTO);
  }

  async createDepartment(
    actorUserId: string,
    input: CreateDepartmentInput,
  ): Promise<DepartmentDTO> {
    const duplicate = await this.repo.findDepartmentByNameAndJurisdiction(
      input.name,
      input.jurisdictionCode,
    );
    if (duplicate) {
      throw new AppError(
        409,
        'DEPARTMENT_EXISTS',
        'A department with that name and jurisdiction code already exists.',
      );
    }

    const created = await this.repo.createDepartment({
      name: input.name,
      jurisdictionCode: input.jurisdictionCode,
      isActive: input.isActive,
    });

    await this.auditService.record({
      actorUserId,
      action: 'DEPARTMENT_CREATED',
      resourceType: 'DEPARTMENT',
      resourceId: created.id,
      metadata: {
        name: created.name,
        jurisdictionCode: created.jurisdictionCode,
        isActive: created.isActive,
      },
    });

    return toDepartmentDTO(created);
  }

  async updateDepartment(
    actorUserId: string,
    departmentId: string,
    input: UpdateDepartmentInput,
  ): Promise<DepartmentDTO> {
    const existing = await this.repo.findDepartmentById(departmentId);
    if (!existing) {
      throw new AppError(404, 'DEPARTMENT_NOT_FOUND', 'Department not found.');
    }

    const nextName = input.name ?? existing.name;
    const nextJurisdiction = input.jurisdictionCode ?? existing.jurisdictionCode;
    if (
      nextName !== existing.name ||
      nextJurisdiction !== existing.jurisdictionCode
    ) {
      const conflict = await this.repo.findDepartmentByNameAndJurisdiction(
        nextName,
        nextJurisdiction,
      );
      if (conflict && conflict.id !== existing.id) {
        throw new AppError(
          409,
          'DEPARTMENT_EXISTS',
          'Another department with that name and jurisdiction code already exists.',
        );
      }
    }

    const updated = await this.repo.updateDepartment(departmentId, input);

    await this.auditService.record({
      actorUserId,
      action: 'DEPARTMENT_UPDATED',
      resourceType: 'DEPARTMENT',
      resourceId: updated.id,
      metadata: {
        name: updated.name,
        jurisdictionCode: updated.jurisdictionCode,
        isActive: updated.isActive,
      },
    });

    return toDepartmentDTO(updated);
  }

  async listCategories(includeInactive: boolean): Promise<CategoryDTO[]> {
    const rows = await this.repo.listCategories(includeInactive);
    return rows.map(toCategoryDTO);
  }

  async createCategory(
    actorUserId: string,
    input: CreateCategoryInput,
  ): Promise<CategoryDTO> {
    const duplicate = await this.repo.findCategoryByCode(input.code);
    if (duplicate) {
      throw new AppError(
        409,
        'CATEGORY_EXISTS',
        'A category with that code already exists.',
      );
    }

    const created = await this.repo.createCategory(input);

    await this.auditService.record({
      actorUserId,
      action: 'CATEGORY_CREATED',
      resourceType: 'CATEGORY',
      resourceId: created.id,
      metadata: { code: created.code, name: created.name, isActive: created.isActive },
    });

    return toCategoryDTO(created);
  }

  async updateCategory(
    actorUserId: string,
    categoryId: string,
    input: UpdateCategoryInput,
  ): Promise<CategoryDTO> {
    const existing = await this.repo.findCategoryById(categoryId);
    if (!existing) {
      throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
    }

    const updated = await this.repo.updateCategory(categoryId, input);

    await this.auditService.record({
      actorUserId,
      action: 'CATEGORY_UPDATED',
      resourceType: 'CATEGORY',
      resourceId: updated.id,
      metadata: { code: updated.code, isActive: updated.isActive },
    });

    return toCategoryDTO(updated);
  }

  async listRoleAssignments(): Promise<StaffRoleAssignmentDTO[]> {
    const rows = await this.repo.listAllRoleAssignments();
    return rows.map(toStaffRoleAssignmentDTO);
  }

  async assignStaffRole(
    actorUserId: string,
    input: AssignStaffRoleInput,
  ): Promise<StaffRoleAssignmentDTO> {
    const exists = await this.repo.userExists(input.userId);
    if (!exists) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Target user account was not found.');
    }

    if (input.departmentId) {
      const dept = await this.repo.findDepartmentById(input.departmentId);
      if (!dept || !dept.isActive) {
        throw new AppError(
          400,
          'INVALID_DEPARTMENT',
          'Target department does not exist or is inactive.',
        );
      }
    }

    const duplicate = await this.repo.findDuplicateRoleAssignment({
      userId: input.userId,
      departmentId: input.departmentId,
      role: input.role,
    });
    if (duplicate) {
      throw new AppError(
        409,
        'ROLE_ALREADY_ASSIGNED',
        'This staff role assignment already exists.',
      );
    }

    const created = await this.repo.createRoleAssignment({
      userId: input.userId,
      departmentId: input.departmentId,
      role: input.role,
    });

    await this.auditService.record({
      actorUserId,
      action: 'STAFF_ROLE_ASSIGNED',
      resourceType: 'USER_DEPARTMENT_ROLE',
      resourceId: created.id,
      reason: input.reason,
      metadata: {
        targetUserId: created.userId,
        departmentId: created.departmentId,
        role: created.role,
      },
    });

    return toStaffRoleAssignmentDTO(created);
  }

  async revokeStaffRole(
    actorUserId: string,
    roleAssignmentId: string,
    reason: string,
  ): Promise<void> {
    const existing = await this.repo.findRoleAssignmentById(roleAssignmentId);
    if (!existing) {
      throw new AppError(404, 'ROLE_ASSIGNMENT_NOT_FOUND', 'Role assignment not found.');
    }

    if (
      existing.userId === actorUserId &&
      existing.role === 'ADMIN' &&
      existing.departmentId === null
    ) {
      throw new AppError(
        400,
        'CANNOT_REVOKE_OWN_GLOBAL_ADMIN',
        'You cannot revoke your own platform administrator role.',
      );
    }

    await this.repo.deleteRoleAssignment(roleAssignmentId);

    await this.auditService.record({
      actorUserId,
      action: 'STAFF_ROLE_REVOKED',
      resourceType: 'USER_DEPARTMENT_ROLE',
      resourceId: existing.id,
      reason,
      metadata: {
        targetUserId: existing.userId,
        departmentId: existing.departmentId,
        role: existing.role,
      },
    });
  }
}
