import { z } from 'zod';

/**
 * Supports both docs/05 base category codes and granular Phase 4 citizen categories.
 */
export const reportCategorySchema = z.enum([
  'ROAD_INFRASTRUCTURE',
  'WASTE_SANITATION',
  'WATER_LEAKAGE',
  'DRAINAGE_PROBLEM',
  'DRAINAGE_WATER',
  'STREETLIGHT_PUBLIC_FACILITY',
  'PUBLIC_SANITATION',
  'ELECTRICITY_INFRASTRUCTURE',
  'PUBLIC_HEALTH_ENVIRONMENT',
  'PUBLIC_SPACE_SAFETY',
  'OTHER',
]);

export const confidentialityModeSchema = z.enum(['NORMAL', 'CONFIDENTIAL']);

const optionalHttpUrlSchema = z
  .string()
  .trim()
  .max(2000, 'URL must not exceed 2000 characters.')
  .optional()
  .transform((value) => (value ? value : undefined))
  .refine((value) => {
    if (!value) return true;
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Enter a valid http:// or https:// URL.');

export const createReportSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, 'Issue title must be at least 5 characters.')
    .max(120, 'Issue title must not exceed 120 characters.'),
  categoryCode: reportCategorySchema,
  description: z
    .string()
    .trim()
    .min(20, 'Please describe the issue in at least 20 characters.')
    .max(5000, 'Description must not exceed 5000 characters.'),
  locationText: z
    .string()
    .trim()
    .min(3, 'Please provide a location or locality description.')
    .max(250, 'Location text must not exceed 250 characters.'),
  latitude: z.coerce
    .number({ invalid_type_error: 'Valid latitude is required.' })
    .min(-90, 'Latitude must be between -90 and 90.')
    .max(90, 'Latitude must be between -90 and 90.'),
  longitude: z.coerce
    .number({ invalid_type_error: 'Valid longitude is required.' })
    .min(-180, 'Longitude must be between -180 and 180.')
    .max(180, 'Longitude must be between -180 and 180.'),
  socialMediaUrl: optionalHttpUrlSchema,
  additionalNotes: z
    .string()
    .trim()
    .max(1500, 'Additional notes must not exceed 1500 characters.')
    .optional()
    .transform((value) => (value ? value : undefined)),
  confidentialityMode: confidentialityModeSchema.default('NORMAL'),
});

export const reportStatusFilterSchema = z.enum([
  'ALL',
  'SUBMITTED',
  'UNDER_REVIEW',
  'ASSIGNED',
  'IN_PROGRESS',
  'RESOLVED',
  'REJECTED',
  'NEEDS_INFORMATION',
]);

export const listMyReportsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  status: reportStatusFilterSchema.optional().default('ALL'),
  search: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((value) => (value ? value : undefined)),
});

export const updateConfidentialitySchema = z.object({
  confidentialityMode: confidentialityModeSchema,
});

export type CreateReportInput = z.infer<typeof createReportSchema>;
export type UpdateConfidentialityInput = z.infer<typeof updateConfidentialitySchema>;
export type ListMyReportsQuery = z.infer<typeof listMyReportsQuerySchema>;
