import type { UserRole } from '../../contracts/enums.js';

export interface DepartmentRecord {
  id: string;
  name: string;
  jurisdictionCode: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CategoryRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserDepartmentRoleRecord {
  id: string;
  userId: string;
  departmentId: string | null;
  role: UserRole;
  createdAt: Date;
  departmentName?: string | null;
  departmentIsActive?: boolean | null;
  userDisplayName?: string;
}

export interface DepartmentDTO {
  id: string;
  name: string;
  jurisdictionCode: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryDTO {
  id: string;
  code: string;
  name: string;
  description: string;
  isActive: boolean;
}

export interface StaffRoleAssignmentDTO {
  id: string;
  userId: string;
  departmentId: string | null;
  departmentName: string | null;
  role: UserRole;
  createdAt: string;
}

export function toDepartmentDTO(d: DepartmentRecord): DepartmentDTO {
  return {
    id: d.id,
    name: d.name,
    jurisdictionCode: d.jurisdictionCode,
    isActive: d.isActive,
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
  };
}

export function toCategoryDTO(c: CategoryRecord): CategoryDTO {
  return {
    id: c.id,
    code: c.code,
    name: c.name,
    description: c.description,
    isActive: c.isActive,
  };
}

export function toStaffRoleAssignmentDTO(
  r: UserDepartmentRoleRecord,
): StaffRoleAssignmentDTO {
  return {
    id: r.id,
    userId: r.userId,
    departmentId: r.departmentId,
    departmentName: r.departmentName ?? null,
    role: r.role,
    createdAt: r.createdAt.toISOString(),
  };
}
