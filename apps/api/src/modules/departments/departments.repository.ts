import type { PrismaClient } from '@prisma/client';
import type { UserRole } from '../../contracts/enums.js';
import type { StaffRoleAssignment, StaffRoleLookup } from '../../middleware/authorize.js';
import type {
  CategoryRecord,
  DepartmentRecord,
  UserDepartmentRoleRecord,
} from './departments.types.js';

export interface DepartmentsRepository extends StaffRoleLookup {
  listDepartments(includeInactive: boolean): Promise<DepartmentRecord[]>;
  findDepartmentById(id: string): Promise<DepartmentRecord | null>;
  findDepartmentByNameAndJurisdiction(
    name: string,
    jurisdictionCode: string,
  ): Promise<DepartmentRecord | null>;
  createDepartment(data: {
    name: string;
    jurisdictionCode: string;
    isActive: boolean;
  }): Promise<DepartmentRecord>;
  updateDepartment(
    id: string,
    data: Partial<{ name: string; jurisdictionCode: string; isActive: boolean }>,
  ): Promise<DepartmentRecord>;

  listCategories(includeInactive: boolean): Promise<CategoryRecord[]>;
  findCategoryById(id: string): Promise<CategoryRecord | null>;
  findCategoryByCode(code: string): Promise<CategoryRecord | null>;
  createCategory(data: {
    code: string;
    name: string;
    description: string;
    isActive: boolean;
  }): Promise<CategoryRecord>;
  updateCategory(
    id: string,
    data: Partial<{ name: string; description: string; isActive: boolean }>,
  ): Promise<CategoryRecord>;

  listAllRoleAssignments(): Promise<UserDepartmentRoleRecord[]>;
  findRoleAssignmentById(id: string): Promise<UserDepartmentRoleRecord | null>;
  findDuplicateRoleAssignment(params: {
    userId: string;
    departmentId: string | null;
    role: UserRole;
  }): Promise<UserDepartmentRoleRecord | null>;
  createRoleAssignment(data: {
    userId: string;
    departmentId: string | null;
    role: UserRole;
  }): Promise<UserDepartmentRoleRecord>;
  deleteRoleAssignment(id: string): Promise<void>;
  userExists(userId: string): Promise<boolean>;
}

export class PrismaDepartmentsRepository implements DepartmentsRepository {
  private readonly db: PrismaClient;

  constructor(db: PrismaClient) {
    this.db = db;
  }

  async isUserActive(userId: string): Promise<boolean> {
    const user = await this.db.user.findUnique({
      where: { id: userId },
      select: { isActive: true },
    });
    return Boolean(user?.isActive);
  }

  async userExists(userId: string): Promise<boolean> {
    const user = await this.db.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    return Boolean(user);
  }

  async findActiveRoleAssignmentsForUser(userId: string): Promise<StaffRoleAssignment[]> {
    const rows = await this.db.userDepartmentRole.findMany({
      where: { userId },
      include: { department: { select: { name: true, isActive: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      role: row.role,
      departmentId: row.departmentId,
      departmentName: row.department?.name ?? null,
      departmentIsActive: row.department ? row.department.isActive : null,
    }));
  }

  async listDepartments(includeInactive: boolean): Promise<DepartmentRecord[]> {
    return this.db.department.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: [{ jurisdictionCode: 'asc' }, { name: 'asc' }],
    });
  }

  async findDepartmentById(id: string): Promise<DepartmentRecord | null> {
    return this.db.department.findUnique({ where: { id } });
  }

  async findDepartmentByNameAndJurisdiction(
    name: string,
    jurisdictionCode: string,
  ): Promise<DepartmentRecord | null> {
    return this.db.department.findUnique({
      where: { name_jurisdictionCode: { name, jurisdictionCode } },
    });
  }

  async createDepartment(data: {
    name: string;
    jurisdictionCode: string;
    isActive: boolean;
  }): Promise<DepartmentRecord> {
    return this.db.department.create({ data });
  }

  async updateDepartment(
    id: string,
    data: Partial<{ name: string; jurisdictionCode: string; isActive: boolean }>,
  ): Promise<DepartmentRecord> {
    return this.db.department.update({ where: { id }, data });
  }

  async listCategories(includeInactive: boolean): Promise<CategoryRecord[]> {
    return this.db.category.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async findCategoryById(id: string): Promise<CategoryRecord | null> {
    return this.db.category.findUnique({ where: { id } });
  }

  async findCategoryByCode(code: string): Promise<CategoryRecord | null> {
    return this.db.category.findUnique({ where: { code } });
  }

  async createCategory(data: {
    code: string;
    name: string;
    description: string;
    isActive: boolean;
  }): Promise<CategoryRecord> {
    return this.db.category.create({ data });
  }

  async updateCategory(
    id: string,
    data: Partial<{ name: string; description: string; isActive: boolean }>,
  ): Promise<CategoryRecord> {
    return this.db.category.update({ where: { id }, data });
  }

  async listAllRoleAssignments(): Promise<UserDepartmentRoleRecord[]> {
    const rows = await this.db.userDepartmentRole.findMany({
      include: {
        department: { select: { name: true, isActive: true } },
        user: { select: { displayName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      departmentId: r.departmentId,
      role: r.role,
      createdAt: r.createdAt,
      departmentName: r.department?.name ?? null,
      departmentIsActive: r.department ? r.department.isActive : null,
      userDisplayName: r.user.displayName,
    }));
  }

  async findRoleAssignmentById(id: string): Promise<UserDepartmentRoleRecord | null> {
    const r = await this.db.userDepartmentRole.findUnique({
      where: { id },
      include: { department: { select: { name: true, isActive: true } } },
    });
    if (!r) return null;
    return {
      id: r.id,
      userId: r.userId,
      departmentId: r.departmentId,
      role: r.role,
      createdAt: r.createdAt,
      departmentName: r.department?.name ?? null,
      departmentIsActive: r.department ? r.department.isActive : null,
    };
  }

  async findDuplicateRoleAssignment(params: {
    userId: string;
    departmentId: string | null;
    role: UserRole;
  }): Promise<UserDepartmentRoleRecord | null> {
    return this.db.userDepartmentRole.findFirst({
      where: {
        userId: params.userId,
        departmentId: params.departmentId,
        role: params.role,
      },
    });
  }

  async createRoleAssignment(data: {
    userId: string;
    departmentId: string | null;
    role: UserRole;
  }): Promise<UserDepartmentRoleRecord> {
    const r = await this.db.userDepartmentRole.create({
      data,
      include: { department: { select: { name: true, isActive: true } } },
    });
    return {
      id: r.id,
      userId: r.userId,
      departmentId: r.departmentId,
      role: r.role,
      createdAt: r.createdAt,
      departmentName: r.department?.name ?? null,
      departmentIsActive: r.department ? r.department.isActive : null,
    };
  }

  async deleteRoleAssignment(id: string): Promise<void> {
    await this.db.userDepartmentRole.delete({ where: { id } });
  }
}
