import type { ModerationStatus, ReportStatus } from '../../contracts/enums.js';

export type ModerationReasonCategory =
  | 'SPAM'
  | 'THREAT'
  | 'HARASSMENT'
  | 'PII_EXPOSURE'
  | 'UNSAFE_EVIDENCE'
  | 'MALICIOUS_UPLOAD'
  | 'UNSUPPORTED_ACCUSATION'
  | 'OTHER';

export interface ModerationQueueReportItem {
  id: string;
  publicReference: string;
  title: string;
  description: string;
  categoryName: string;
  status: ReportStatus;
  isFlagged: boolean;
  moderationStatus: ModerationStatus;
  moderationReason: string | null;
  createdAt: Date;
}

export interface ModerationQueueEvidenceItem {
  id: string;
  reportId: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: bigint;
  moderationStatus: ModerationStatus;
  moderationReason: string | null;
  uploadedAt: Date;
}

export interface ModerationQueueDTO {
  reports: Array<{
    id: string;
    publicReference: string;
    title: string;
    description: string;
    categoryName: string;
    status: ReportStatus;
    isFlagged: boolean;
    moderationStatus: ModerationStatus;
    moderationReason: string | null;
    createdAt: string;
  }>;
  evidence: Array<{
    id: string;
    reportId: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    moderationStatus: ModerationStatus;
    moderationReason: string | null;
    uploadedAt: string;
  }>;
}
