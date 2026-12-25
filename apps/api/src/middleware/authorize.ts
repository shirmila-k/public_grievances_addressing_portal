import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../contracts/enums.js';
import { AppError } from '../lib/errors.js';
import type { AuthenticatedRequest } from './authenticate.js';

/**
 * Fine-grained permission matrix for CivicSignal staff roles.
 * Never grant all staff members administrator permissions.
 */
export type StaffPermission =
  | 'cases:read_scoped'
  | 'cases:update_status'
  | 'cases:request_info'
  | 'cases:add_note'
  | 'cases:assign'
  | 'cases:reassign'
  | 'cases:reopen'
  | 'moderation:read_queue'
  | 'moderation:review'
  | 'admin:departments'
  | 'admin:categories'
  | 'admin:routing_rules'
  | 'admin:staff_roles'
  | 'admin:audit_logs'
  | 'admin:analytics';

const ROLE_PERMISSIONS: Record<UserRole, readonly StaffPermission[]> = {
  REVIEWER: [
    'cases:read_scoped',
    'cases:update_status',
    'cases:request_info',
    'cases:add_note',
    'cases:assign',
  ],
  MODERATOR: [
    'moderation:read_queue',
    'moderation:review',
    'cases:reopen',
  ],
  ADMIN: [
    'cases:read_scoped',
    'cases:update_status',
    'cases:request_info',
    'cases:add_note',
    'cases:assign',
    'cases:reassign',
    'cases:reopen',
    'moderation:read_queue',
    'moderation:review',
    'admin:departments',
    'admin:categories',
    'admin:routing_rules',
    'admin:staff_roles',
    'admin:audit_logs',
    'admin:analytics',
  ],
};

export interface StaffRoleAssignment {
  id: string;
  role: UserRole;
  departmentId: string | null;
  departmentName: string | null;
  departmentIsActive: boolean | null;
}

export interface StaffContext {
  userId: string;
  roles: UserRole[];
  assignments: StaffRoleAssignment[];
  /** Active department IDs where the user holds REVIEWER (or scoped ADMIN/MODERATOR). */
  scopedDepartmentIds: string[];
  /** True only when user has a platform-wide role assignment (departmentId === null). */
  hasGlobalAdminAccess: boolean;
  hasGlobalModeratorAccess: boolean;
  hasGlobalCaseAccess: boolean;
}

export interface StaffAuthenticatedRequest extends AuthenticatedRequest {
  staff?: StaffContext;
}

export interface StaffRoleLookup {
  findActiveRoleAssignmentsForUser(userId: string): Promise<StaffRoleAssignment[]>;
  isUserActive(userId: string): Promise<boolean>;
}

export function buildStaffContext(
  userId: string,
  rawAssignments: StaffRoleAssignment[],
): StaffContext {
  // Exclude department-scoped assignments referencing deactivated departments.
  const activeAssignments = rawAssignments.filter(
    (a) => a.departmentId === null || a.departmentIsActive === true,
  );

  const roles = Array.from(new Set(activeAssignments.map((a) => a.role)));
  const scopedDepartmentIds = Array.from(
    new Set(
      activeAssignments
        .map((a) => a.departmentId)
        .filter((id): id is string => id !== null),
    ),
  );

  const hasGlobalAdminAccess = activeAssignments.some(
    (a) => a.role === 'ADMIN' && a.departmentId === null,
  );
  const hasGlobalModeratorAccess = activeAssignments.some(
    (a) => (a.role === 'MODERATOR' || a.role === 'ADMIN') && a.departmentId === null,
  );
  const hasGlobalCaseAccess = hasGlobalAdminAccess;

  return {
    userId,
    roles,
    assignments: activeAssignments,
    scopedDepartmentIds,
    hasGlobalAdminAccess,
    hasGlobalModeratorAccess,
    hasGlobalCaseAccess,
  };
}

export function staffHasRole(staff: StaffContext, allowedRoles: UserRole[]): boolean {
  return allowedRoles.some((role) => staff.roles.includes(role));
}

export function staffHasPermission(staff: StaffContext, permission: StaffPermission): boolean {
  return staff.roles.some((role) => ROLE_PERMISSIONS[role].includes(permission));
}

export function staffCanAccessDepartment(
  staff: StaffContext,
  departmentId: string | null,
): boolean {
  if (staff.hasGlobalCaseAccess) return true;
  if (!departmentId) return false;
  return staff.assignments.some(
    (a) =>
      a.departmentId === departmentId &&
      a.departmentIsActive === true &&
      (a.role === 'REVIEWER' || a.role === 'ADMIN'),
  );
}

/**
 * Verifies the authenticated user is active AND holds at least one active staff role.
 * Must run AFTER `createAuthenticateMiddleware(authService)`.
 */
export function createRequireStaffMiddleware(roleLookup: StaffRoleLookup) {
  return async (
    req: StaffAuthenticatedRequest,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
        return;
      }

      const isActive = await roleLookup.isUserActive(req.user.id);
      if (!isActive) {
        next(
          new AppError(
            403,
            'STAFF_ACCOUNT_INACTIVE',
            'This staff account is inactive. Contact an administrator.',
          ),
        );
        return;
      }

      const rawAssignments = await roleLookup.findActiveRoleAssignmentsForUser(req.user.id);
      const staff = buildStaffContext(req.user.id, rawAssignments);

      if (staff.roles.length === 0) {
        next(
          new AppError(
            403,
            'STAFF_ACCESS_REQUIRED',
            'You do not have an active staff role to access this resource.',
          ),
        );
        return;
      }

      req.staff = staff;
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Requires at least one of the listed roles.
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: StaffAuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.staff) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
      return;
    }

    if (!staffHasRole(req.staff, allowedRoles)) {
      next(
        new AppError(
          403,
          'FORBIDDEN_ROLE',
          'You do not have permission to perform this action.',
        ),
      );
      return;
    }

    next();
  };
}

/**
 * Requires a specific fine-grained permission mapped from the caller's active role(s).
 */
export function requirePermission(permission: StaffPermission) {
  return (req: StaffAuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.staff) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
      return;
    }

    if (!staffHasPermission(req.staff, permission)) {
      next(
        new AppError(
          403,
          'FORBIDDEN_PERMISSION',
          'You do not have permission to perform this operation.',
        ),
      );
      return;
    }

    next();
  };
}

/**
 * Requires platform-wide ADMIN access (ADMIN role with departmentId === null).
 * Prevents a department-scoped ADMIN from altering global platform settings or other departments.
 */
export function requireGlobalAdmin(
  req: StaffAuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.staff) {
    next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
    return;
  }

  if (!req.staff.hasGlobalAdminAccess) {
    next(
      new AppError(
        403,
        'FORBIDDEN_ADMIN_REQUIRED',
        'Platform administrator permission is required for this operation.',
      ),
    );
    return;
  }

  next();
}

/**
 * Verifies the caller may act on the target department extracted from the request.
 */
export function requireDepartmentScope(
  extractDepartmentId: (req: Request) => string | undefined,
) {
  return (req: StaffAuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.staff) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
      return;
    }

    const departmentId = extractDepartmentId(req);
    if (!departmentId) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Department identifier is required.'));
      return;
    }

    if (!staffCanAccessDepartment(req.staff, departmentId)) {
      next(
        new AppError(
          403,
          'DEPARTMENT_SCOPE_FORBIDDEN',
          'You are not authorized to access this department.',
        ),
      );
      return;
    }

    next();
  };
}
