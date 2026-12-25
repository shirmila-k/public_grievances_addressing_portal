import type { ConfidentialityMode, ReportCategory, ReportStatus } from './common';

export interface CreatedReportSummary {
  publicReference: string;
  status: string;
  confidentialityMode: ConfidentialityMode;
  evidenceCount: number;
  submittedAt: string;
  message: string;
  /** High-entropy token shown ONCE upon creation; only its hash is stored. */
  trackingToken?: string;
}

export interface CreateReportResponse {
  data: CreatedReportSummary;
}

export interface SelectedEvidenceFile {
  id: string;
  file: File;
  kind: 'image' | 'video';
  previewUrl: string | null;
}

export interface SafeEvidenceItem {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  moderationStatus: string;
  uploadedAt: string;
}

export interface SafeCaseEvent {
  eventType: string;
  fromStatus: string | null;
  toStatus: string | null;
  note: string | null;
  createdAt: string;
}

export interface OwnerReportItem {
  publicReference: string;
  title: string;
  description: string;
  categoryCode: ReportCategory;
  status: ReportStatus;
  locationText: string;
  latitude: number;
  longitude: number;
  additionalNotes: string | null;
  confidentialityMode: ConfidentialityMode;
  evidenceCount: number;
  evidence: SafeEvidenceItem[];
  statusHistory: SafeCaseEvent[];
  departmentResponse: {
    message: string;
    respondedAt: string;
  } | null;
  submittedAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export type ReportStatusFilter =
  | 'ALL'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'REJECTED'
  | 'NEEDS_INFORMATION';

export interface ListMyReportsResponse {
  data: {
    reports: OwnerReportItem[];
    pagination: PaginationMeta;
  };
}

export interface OwnerReportResponse {
  data: {
    report: OwnerReportItem;
    message?: string;
  };
}

export interface EvidenceAccessLinkResponse {
  data: {
    evidenceId: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    accessUrl: string;
    expiresAt: string;
  };
}
