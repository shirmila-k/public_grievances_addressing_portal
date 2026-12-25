import { z } from 'zod';
import { moderationStatusSchema } from '../../contracts/enums.js';

export const moderateReportSchema = z.object({
  isFlagged: z.boolean().optional(),
  moderationStatus: moderationStatusSchema,
  reason: z.string().trim().min(5, 'Provide a moderation reason (minimum 5 characters).').max(1000),
});

export const moderateEvidenceSchema = z.object({
  moderationStatus: z.enum(['APPROVED', 'REJECTED']),
  reason: z.string().trim().min(5, 'Provide a moderation reason (minimum 5 characters).').max(1000),
});

export type ModerateReportInput = z.infer<typeof moderateReportSchema>;
export type ModerateEvidenceInput = z.infer<typeof moderateEvidenceSchema>;
