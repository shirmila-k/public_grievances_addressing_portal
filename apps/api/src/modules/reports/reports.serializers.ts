import type { ReportRecord } from './reports.types.js';

export interface SafeEvidenceDTO {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  moderationStatus: string;
  uploadedAt: string;
}

/**
 * Owner-facing safe complaint DTO.
 * Explicitly omits `id` (internal UUID), `reporterUserId`, reporter email/phone,
 * and private `storageKey`.
 */
export interface OwnerReportDTO {
  publicReference: string;
  title: string;
  description: string;
  categoryCode: string;
  status: string;
  locationText: string;
  latitude: number;
  longitude: number;
  additionalNotes: string | null;
  confidentialityMode: string;
  evidenceCount: number;
  evidence: SafeEvidenceDTO[];
  submittedAt: string;
  updatedAt: string;
}

/**
 * Standard non-owner / operational view serializer.
 * Never includes reporter identity, contact info, exact internal IDs, or private storage paths.
 */
export interface OperationalSafeReportDTO {
  publicReference: string;
  title: string;
  description: string;
  categoryCode: string;
  status: string;
  location: {
    label: string;
    precision: 'APPROXIMATE';
  };
  confidentialityMode: string;
  reporter: {
    identityVisible: false;
  };
  submittedAt: string;
  updatedAt: string;
}

export function toOwnerReportDTO(report: ReportRecord): OwnerReportDTO {
  const evidence = (report.evidence ?? []).map((item) => ({
    id: item.id,
    originalFilename: item.originalFilename,
    mimeType: item.mimeType,
    sizeBytes: item.sizeBytes,
    moderationStatus: item.moderationStatus,
    uploadedAt: item.uploadedAt.toISOString(),
  }));

  return {
    publicReference: report.publicReference,
    title: report.title,
    description: report.description,
    categoryCode: report.categoryCode,
    status: report.status,
    locationText: report.locationText,
    latitude: report.latitude,
    longitude: report.longitude,
    additionalNotes: report.additionalNotes,
    confidentialityMode: report.confidentialityMode,
    evidenceCount: evidence.length,
    evidence,
    submittedAt: report.createdAt.toISOString(),
    updatedAt: report.updatedAt.toISOString(),
  };
}

export function toOperationalSafeReportDTO(report: ReportRecord): OperationalSafeReportDTO {
  return {
    publicReference: report.publicReference,
    title: report.title,
    description: report.description,
    categoryCode: report.categoryCode,
    status: report.status,
    location: {
      label: report.locationText,
      precision: 'APPROXIMATE',
    },
    confidentialityMode: report.confidentialityMode,
    reporter: {
      identityVisible: false,
    },
    submittedAt: report.createdAt.toISOString(),
    updatedAt: report.updatedAt.toISOString(),
  };
}
