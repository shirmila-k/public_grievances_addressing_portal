import type { ReportCategory, ReportStatus } from './common';

export interface TrackingTimelineItem {
  status: ReportStatus;
  eventType: string;
  timestamp: string;
  departmentUpdate: string | null;
  responseMessage: string | null;
  resolutionDescription: string | null;
  resolutionEvidence: Array<{
    label: string;
    mimeType: string;
  }>;
}

export interface TrackingViewData {
  publicReference: string;
  title: string;
  categoryCode: ReportCategory;
  status: ReportStatus;
  locationLabel: string;
  submittedAt: string;
  updatedAt: string;
  resolutionDescription: string | null;
  resolutionEvidenceCount: number;
  timeline: TrackingTimelineItem[];
  reporterIdentityVisible: false;
  scope: 'OWNER' | 'PUBLIC_TOKEN';
}

export interface TrackingResponse {
  data: {
    tracking: TrackingViewData;
  };
}

export interface RegenerateTokenResponse {
  data: {
    publicReference: string;
    trackingToken: string;
    expiresAt: string;
    notice: string;
  };
}
