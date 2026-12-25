import { z } from 'zod';
import { moderationStatusSchema } from '../../contracts/enums.js';

export const moderationReasonCategorySchema = z.enum([
  'SPAM',
  'THREAT',
  'HARASSMENT',
  'PII_EXPOSURE',
  'UNSAFE_EVIDENCE',
  'MALICIOUS_UPLOAD',
  'UNSUPPORTED_ACCUSATION',
  'OTHER',
]);

export const moderateReportSchema = z.object({
  isFlagged: z.boolean().optional(),
  moderationStatus: moderationStatusSchema,
  reasonCategory: moderationReasonCategorySchema.optional(),
  reason: z.string().trim().min(5, 'Provide a moderation reason (minimum 5 characters).').max(1000),
});

export const moderateEvidenceSchema = z.object({
  moderationStatus: z.enum(['APPROVED', 'REJECTED']),
  reasonCategory: moderationReasonCategorySchema.optional(),
  reason: z.string().trim().min(5, 'Provide a moderation reason (minimum 5 characters).').max(1000),
});

export type ModerateReportInput = z.infer<typeof moderateReportSchema>;
export type ModerateEvidenceInput = z.infer<typeof moderateEvidenceSchema>;
