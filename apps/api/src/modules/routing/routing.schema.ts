import { z } from 'zod';
import { prioritySchema, uuidSchema } from '../../contracts/enums.js';

export const createRoutingRuleSchema = z.object({
  categoryId: uuidSchema,
  departmentId: uuidSchema,
  jurisdictionCode: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[A-Z0-9_-]+$/i)
    .transform((v) => v.toUpperCase())
    .nullable()
    .optional(),
  priorityOverride: prioritySchema.nullable().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const updateRoutingRuleSchema = z
  .object({
    departmentId: uuidSchema.optional(),
    jurisdictionCode: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .regex(/^[A-Z0-9_-]+$/i)
      .transform((v) => v.toUpperCase())
      .nullable()
      .optional(),
    priorityOverride: prioritySchema.nullable().optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Provide at least one field to update.',
  });

export const suggestRoutingQuerySchema = z.object({
  categoryId: uuidSchema,
  jurisdictionCode: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[A-Z0-9_-]+$/i)
    .transform((v) => v.toUpperCase())
    .optional(),
});

export type SuggestRoutingQuery = z.infer<typeof suggestRoutingQuerySchema>;
export type CreateRoutingRuleInput = z.infer<typeof createRoutingRuleSchema>;
export type UpdateRoutingRuleInput = z.infer<typeof updateRoutingRuleSchema>;
