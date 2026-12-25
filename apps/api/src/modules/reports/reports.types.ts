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
}

export interface CreatedReportDTO {
  publicReference: string;
  status: string;
  confidentialityMode: string;
  evidenceCount: number;
  submittedAt: string;
  message: string;
}

export interface EvidenceAccessLinkDTO {
  evidenceId: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  accessUrl: string;
  expiresAt: string;
}
