import crypto from 'node:crypto';
import type { UserRole } from '../../contracts/enums.js';
import type { StaffRoleAssignment } from '../../middleware/authorize.js';
import type { InMemoryAuthRepository } from '../auth/in-memory-auth.repository.js';
import type { DepartmentsRepository } from './departments.repository.js';
import type {
  CategoryRecord,
  DepartmentRecord,
  UserDepartmentRoleRecord,
} from './departments.types.js';

export class InMemoryDepartmentsRepository implements DepartmentsRepository {
  public departments: DepartmentRecord[] = [];
  public categories: CategoryRecord[] = [];
  public roleAssignments: UserDepartmentRoleRecord[] = [];

  private readonly authRepo: InMemoryAuthRepository;

  constructor(authRepo: InMemoryAuthRepository) {
    this.authRepo = authRepo;
  }

  async isUserActive(userId: string): Promise<boolean> {
    const user = this.authRepo.users.find((u) => u.id === userId);
    return Boolean(user?.isActive);
  }

  async userExists(userId: string): Promise<boolean> {
    return this.authRepo.users.some((u) => u.id === userId);
  }

  async findActiveRoleAssignmentsForUser(userId: string): Promise<StaffRoleAssignment[]> {
    return this.roleAssignments
      .filter((r) => r.userId === userId)
      .map((r) => {
        const dept = r.departmentId
          ? this.departments.find((d) => d.id === r.departmentId)
          : undefined;
        return {
          id: r.id,
          role: r.role,
          departmentId: r.departmentId,
          departmentName: dept?.name ?? null,
          departmentIsActive: dept ? dept.isActive : null,
        };
      });
  }

  async listDepartments(includeInactive: boolean): Promise<DepartmentRecord[]> {
    return this.departments.filter((d) => includeInactive || d.isActive);
  }

  async findDepartmentById(id: string): Promise<DepartmentRecord | null> {
    return this.departments.find((d) => d.id === id) ?? null;
  }

  async findDepartmentByNameAndJurisdiction(
    name: string,
    jurisdictionCode: string,
  ): Promise<DepartmentRecord | null> {
    return (
      this.departments.find(
        (d) => d.name === name && d.jurisdictionCode === jurisdictionCode,
      ) ?? null
    );
  }

  async createDepartment(data: {
    name: string;
    jurisdictionCode: string;
    isActive: boolean;
  }): Promise<DepartmentRecord> {
    const now = new Date();
    const record: DepartmentRecord = {
      id: crypto.randomUUID(),
      ...data,
      createdAt: now,
      updatedAt: now,
    };
    this.departments.push(record);
    return record;
  }

  async updateDepartment(
    id: string,
    data: Partial<{ name: string; jurisdictionCode: string; isActive: boolean }>,
  ): Promise<DepartmentRecord> {
    const dept = this.departments.find((d) => d.id === id);
    if (!dept) throw new Error('Department not found');
    Object.assign(dept, data, { updatedAt: new Date() });
    return dept;
  }

  async listCategories(includeInactive: boolean): Promise<CategoryRecord[]> {
    return this.categories.filter((c) => includeInactive || c.isActive);
  }

  async findCategoryById(id: string): Promise<CategoryRecord | null> {
    return this.categories.find((c) => c.id === id) ?? null;
  }

  async findCategoryByCode(code: string): Promise<CategoryRecord | null> {
    return this.categories.find((c) => c.code === code) ?? null;
  }

  async createCategory(data: {
    code: string;
    name: string;
    description: string;
    isActive: boolean;
  }): Promise<CategoryRecord> {
    const now = new Date();
    const record: CategoryRecord = {
      id: crypto.randomUUID(),
      ...data,
      createdAt: now,
      updatedAt: now,
    };
    this.categories.push(record);
    return record;
  }

  async updateCategory(
    id: string,
    data: Partial<{ name: string; description: string; isActive: boolean }>,
  ): Promise<CategoryRecord> {
    const category = this.categories.find((c) => c.id === id);
    if (!category) throw new Error('Category not found');
    Object.assign(category, data, { updatedAt: new Date() });
    return category;
  }

  async listAllRoleAssignments(): Promise<UserDepartmentRoleRecord[]> {
    return this.roleAssignments.map((r) => {
      const dept = r.departmentId
        ? this.departments.find((d) => d.id === r.departmentId)
        : undefined;
      return {
        ...r,
        departmentName: dept?.name ?? null,
        departmentIsActive: dept ? dept.isActive : null,
      };
    });
  }

  async findRoleAssignmentById(id: string): Promise<UserDepartmentRoleRecord | null> {
    const r = this.roleAssignments.find((item) => item.id === id);
    if (!r) return null;
    const dept = r.departmentId
      ? this.departments.find((d) => d.id === r.departmentId)
      : undefined;
    return {
      ...r,
      departmentName: dept?.name ?? null,
      departmentIsActive: dept ? dept.isActive : null,
    };
  }

  async findDuplicateRoleAssignment(params: {
    userId: string;
    departmentId: string | null;
    role: UserRole;
  }): Promise<UserDepartmentRoleRecord | null> {
    return (
      this.roleAssignments.find(
        (r) =>
          r.userId === params.userId &&
          r.departmentId === params.departmentId &&
          r.role === params.role,
      ) ?? null
    );
  }

  async createRoleAssignment(data: {
    userId: string;
    departmentId: string | null;
    role: UserRole;
  }): Promise<UserDepartmentRoleRecord> {
    const dept = data.departmentId
      ? this.departments.find((d) => d.id === data.departmentId)
      : undefined;
    const record: UserDepartmentRoleRecord = {
      id: crypto.randomUUID(),
      ...data,
      createdAt: new Date(),
      departmentName: dept?.name ?? null,
      departmentIsActive: dept ? dept.isActive : null,
    };
    this.roleAssignments.push(record);
    return record;
  }

  async deleteRoleAssignment(id: string): Promise<void> {
    const idx = this.roleAssignments.findIndex((r) => r.id === id);
    if (idx !== -1) this.roleAssignments.splice(idx, 1);
  }
}
