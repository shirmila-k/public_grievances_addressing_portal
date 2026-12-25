import { z } from 'zod';
import { userRoleSchema, uuidSchema } from '../../contracts/enums.js';

export const idParamSchema = z.object({
  id: uuidSchema,
});

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2, 'Department name must be at least 2 characters.').max(120),
  jurisdictionCode: z
    .string()
    .trim()
    .min(2, 'Jurisdiction code must be at least 2 characters.')
    .max(60)
    .regex(/^[A-Z0-9_-]+$/i, 'Jurisdiction code may only contain letters, numbers, _ and -.')
    .transform((v) => v.toUpperCase()),
  isActive: z.boolean().optional().default(true),
});

export const updateDepartmentSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    jurisdictionCode: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .regex(/^[A-Z0-9_-]+$/i)
      .transform((v) => v.toUpperCase())
      .optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Provide at least one field to update.',
  });

export const createCategorySchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[A-Z0-9_]+$/i, 'Category code may only contain letters, numbers, and underscores.')
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(1000),
  isActive: z.boolean().optional().default(true),
});

export const updateCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().min(5).max(1000).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Provide at least one field to update.',
  });

export const assignStaffRoleSchema = z
  .object({
    userId: uuidSchema,
    departmentId: uuidSchema.nullable().default(null),
    role: userRoleSchema,
    reason: z.string().trim().min(5, 'Provide a reason for assigning this role.').max(500),
  })
  .superRefine((value, ctx) => {
    if (value.role === 'REVIEWER' && value.departmentId === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['departmentId'],
        message: 'A REVIEWER role must be assigned to a specific department.',
      });
    }
  });

export const revokeStaffRoleSchema = z.object({
  reason: z.string().trim().min(5, 'Provide a reason for revoking this role.').max(500),
});

export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type AssignStaffRoleInput = z.infer<typeof assignStaffRoleSchema>;
export type RevokeStaffRoleInput = z.infer<typeof revokeStaffRoleSchema>;
