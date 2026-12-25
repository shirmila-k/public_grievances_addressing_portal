import { z } from 'zod';
import {
  paginationQuerySchema,
  prioritySchema,
  reportCategoryCodeSchema,
  reportStatusSchema,
  uuidSchema,
} from '../../contracts/enums.js';

export const staffReportsQuerySchema = paginationQuerySchema.extend({
  status: reportStatusSchema.optional(),
  categoryCode: reportCategoryCodeSchema.optional(),
  departmentId: uuidSchema.optional(),
  priority: prioritySchema.optional(),
  search: z.string().trim().min(1).max(120).optional(),
  assignedToMe: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export const updateCaseStatusSchema = z.object({
  status: reportStatusSchema,
  note: z.string().trim().max(2000).optional(),
  isPublic: z.boolean().optional().default(true),
});

export const eligibleReviewersQuerySchema = z.object({
  departmentId: uuidSchema,
});

export const assignCaseSchema = z.object({
  departmentId: uuidSchema,
  reviewerId: uuidSchema.nullable().optional(),
  reason: z.string().trim().max(1000).optional(),
});

export const addCaseNoteSchema = z.object({
  note: z.string().trim().min(3, 'Note must be at least 3 characters.').max(2000),
  isPublic: z.boolean().optional().default(false),
});

export const evidenceAccessRequestSchema = z.object({
  evidenceId: uuidSchema,
  reason: z.string().trim().min(5, 'Provide a reason for accessing evidence.').max(500),
});

export type EligibleReviewersQuery = z.infer<typeof eligibleReviewersQuerySchema>;
export type StaffReportsQuery = z.infer<typeof staffReportsQuerySchema>;
export type UpdateCaseStatusInput = z.infer<typeof updateCaseStatusSchema>;
export type AssignCaseInput = z.infer<typeof assignCaseSchema>;
export type AddCaseNoteInput = z.infer<typeof addCaseNoteSchema>;
export type EvidenceAccessRequestInput = z.infer<typeof evidenceAccessRequestSchema>;
