export interface EvidenceRecord {
  id: string;
  reportId: string;
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  moderationStatus: string;
  uploadedAt: Date;
}

export interface CaseEventRecord {
  id: string;
  reportId: string;
  actorUserId: string | null;
  eventType: string;
  fromStatus: string | null;
  toStatus: string | null;
  note: string | null;
  createdAt: Date;
}

export interface ReportRecord {
  id: string;
  publicReference: string;
  reporterUserId: string;
  categoryCode: string;
  title: string;
  description: string;
  additionalNotes: string | null;
  locationText: string;
  latitude: number;
  longitude: number;
  confidentialityMode: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  evidence?: EvidenceRecord[];
  events?: CaseEventRecord[];
}

export interface PaginatedReportsResult {
  items: ReportRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CreatedReportDTO {
  publicReference: string;
  status: string;
  confidentialityMode: string;
  evidenceCount: number;
  submittedAt: string;
  message: string;
  /** High-entropy token returned ONCE on submission (only its SHA-256 hash is persisted). */
  trackingToken?: string;
}

export interface EvidenceAccessLinkDTO {
  evidenceId: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  accessUrl: string;
  expiresAt: string;
}
