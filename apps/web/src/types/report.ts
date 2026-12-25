import type { ConfidentialityMode } from './common';

export interface CreatedReportSummary {
  publicReference: string;
  status: string;
  confidentialityMode: ConfidentialityMode;
  evidenceCount: number;
  submittedAt: string;
  message: string;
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
