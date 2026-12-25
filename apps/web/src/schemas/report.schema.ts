import { z } from 'zod';
import type { ReportCategory } from '@/types';

export const MAX_EVIDENCE_FILES = 5;
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_VIDEO_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
]);

export const ISSUE_CATEGORY_OPTIONS: Array<{
  value: ReportCategory;
  label: string;
  helper: string;
}> = [
  {
    value: 'ROAD_INFRASTRUCTURE',
    label: 'Road damage',
    helper: 'Potholes, cracked pavement, damaged footpaths',
  },
  {
    value: 'WASTE_SANITATION',
    label: 'Garbage accumulation',
    helper: 'Overflowing bins, uncollected waste dumps',
  },
  {
    value: 'WATER_LEAKAGE',
    label: 'Water leakage',
    helper: 'Broken pipes, leaking public taps or mains',
  },
  {
    value: 'DRAINAGE_PROBLEM',
    label: 'Drainage problems',
    helper: 'Blocked drains, waterlogging, open grates',
  },
  {
    value: 'STREETLIGHT_PUBLIC_FACILITY',
    label: 'Streetlight problems',
    helper: 'Non-working or flickering public lighting',
  },
  {
    value: 'PUBLIC_SANITATION',
    label: 'Public sanitation',
    helper: 'Public toilet upkeep, hygiene concerns',
  },
  {
    value: 'ELECTRICITY_INFRASTRUCTURE',
    label: 'Electricity-related public infrastructure',
    helper: 'Damaged utility poles, exposed public cables (not emergencies)',
  },
  {
    value: 'OTHER',
    label: 'Other',
    helper: 'Other civic or public-space concerns',
  },
];

const reportCategoryEnum = z.enum([
  'ROAD_INFRASTRUCTURE',
  'WASTE_SANITATION',
  'WATER_LEAKAGE',
  'DRAINAGE_PROBLEM',
  'STREETLIGHT_PUBLIC_FACILITY',
  'PUBLIC_SANITATION',
  'ELECTRICITY_INFRASTRUCTURE',
  'OTHER',
]);

export const reportIssueFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, 'Issue title must be at least 5 characters.')
    .max(120, 'Issue title must not exceed 120 characters.'),
  categoryCode: reportCategoryEnum,
  description: z
    .string()
    .trim()
    .min(20, 'Please explain the issue in at least 20 characters.')
    .max(5000, 'Description must not exceed 5000 characters.'),
  locationText: z
    .string()
    .trim()
    .min(3, 'Enter a locality, street area, or landmark.')
    .max(250, 'Location text must not exceed 250 characters.'),
  latitude: z
    .number({ invalid_type_error: 'Please select a location on the map or use GPS.' })
    .min(-90, 'Latitude must be between -90 and 90.')
    .max(90, 'Latitude must be between -90 and 90.'),
  longitude: z
    .number({ invalid_type_error: 'Please select a location on the map or use GPS.' })
    .min(-180, 'Longitude must be between -180 and 180.')
    .max(180, 'Longitude must be between -180 and 180.'),
  socialMediaUrl: z
    .string()
    .trim()
    .max(2000, 'URL must not exceed 2000 characters.')
    .refine((value) => {
      if (!value) return true;
      try {
        const parsed = new URL(value);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    }, 'Enter a valid http:// or https:// URL.'),
  additionalNotes: z
    .string()
    .trim()
    .max(1500, 'Additional notes must not exceed 1500 characters.'),
  confidentialityMode: z.enum(['NORMAL', 'CONFIDENTIAL']),
});

export type ReportIssueFormValues = z.infer<typeof reportIssueFormSchema>;

export function validateClientEvidenceFile(file: File): {
  valid: boolean;
  kind?: 'image' | 'video';
  error?: string;
} {
  if (ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      return {
        valid: false,
        error: `"${file.name}" exceeds the 5 MB limit for images.`,
      };
    }
    return { valid: true, kind: 'image' };
  }

  if (ALLOWED_VIDEO_MIME_TYPES.has(file.type)) {
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      return {
        valid: false,
        error: `"${file.name}" exceeds the 25 MB limit for videos.`,
      };
    }
    return { valid: true, kind: 'video' };
  }

  return {
    valid: false,
    error: `"${file.name}" is not a supported format. Allowed: JPEG, PNG, WebP, GIF, MP4, MOV, WebM.`,
  };
}
