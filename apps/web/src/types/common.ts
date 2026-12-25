/**
 * Shared frontend TypeScript types aligned with docs/05_DATABASE_AND_API_DESIGN.md.
 * Keep these enums synchronized with the backend Zod contracts once Phase 2+ begins.
 */

export type ReportCategory =
  | 'ROAD_INFRASTRUCTURE'
  | 'WASTE_SANITATION'
  | 'WATER_LEAKAGE'
  | 'DRAINAGE_PROBLEM'
  | 'DRAINAGE_WATER'
  | 'STREETLIGHT_PUBLIC_FACILITY'
  | 'PUBLIC_SANITATION'
  | 'ELECTRICITY_INFRASTRUCTURE'
  | 'PUBLIC_HEALTH_ENVIRONMENT'
  | 'PUBLIC_SPACE_SAFETY'
  | 'OTHER';

export type ConfidentialityMode = 'NORMAL' | 'CONFIDENTIAL';

export type ReportStatus =
  | 'SUBMITTED'
  | 'TRIAGE'
  | 'UNDER_REVIEW'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'NEEDS_INFORMATION'
  | 'ESCALATED'
  | 'RESOLVED'
  | 'REJECTED'
  | 'REOPENED';

export type Priority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT_REVIEW';

export type PrivacyMode = 'PRIVATE_CONTACT' | 'NO_CONTACT';

export type ModerationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: ApiFieldError[];
  };
}
