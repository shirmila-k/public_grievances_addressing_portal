import { z } from 'zod';

/**
 * Shared domain enums synchronized with docs/05_DATABASE_AND_API_DESIGN.md
 * and apps/web/src/types/common.ts.
 */

export const userRoleSchema = z.enum(['REVIEWER', 'MODERATOR', 'ADMIN']);
export type UserRole = z.infer<typeof userRoleSchema>;

export const reportCategoryCodeSchema = z.enum([
  'ROAD_INFRASTRUCTURE',
  'WASTE_SANITATION',
  'DRAINAGE_WATER',
  'STREETLIGHT_PUBLIC_FACILITY',
  'PUBLIC_HEALTH_ENVIRONMENT',
  'PUBLIC_SPACE_SAFETY',
  'OTHER',
]);
export type ReportCategoryCode = z.infer<typeof reportCategoryCodeSchema>;

export const reportStatusSchema = z.enum([
  'SUBMITTED',
  'TRIAGE',
  'UNDER_REVIEW',
  'ASSIGNED',
  'IN_PROGRESS',
  'NEEDS_INFORMATION',
  'ESCALATED',
  'RESOLVED',
  'REJECTED',
  'REOPENED',
]);
export type ReportStatus = z.infer<typeof reportStatusSchema>;

export const prioritySchema = z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT_REVIEW']);
export type Priority = z.infer<typeof prioritySchema>;

export const privacyModeSchema = z.enum(['PRIVATE_CONTACT', 'NO_CONTACT']);
export type PrivacyMode = z.infer<typeof privacyModeSchema>;

export const moderationStatusSchema = z.enum(['PENDING', 'APPROVED', 'REJECTED']);
export type ModerationStatus = z.infer<typeof moderationStatusSchema>;

export const caseEventTypeSchema = z.enum([
  'SUBMITTED',
  'ASSIGNED',
  'REASSIGNED',
  'STATUS_CHANGED',
  'PRIORITY_CHANGED',
  'RECLASSIFIED',
  'NOTE_ADDED',
  'CLARIFICATION_REQUESTED',
  'CLARIFICATION_ADDED',
  'MODERATION_FLAGGED',
  'MODERATION_APPROVED',
  'MODERATION_REJECTED',
  'EVIDENCE_MODERATED',
]);
export type CaseEventType = z.infer<typeof caseEventTypeSchema>;

export const uuidSchema = z.string().uuid('Must be a valid UUID identifier.');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
