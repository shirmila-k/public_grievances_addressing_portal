export interface TrackingCredentialRecord {
  id: string;
  reportId: string;
  tokenHash: string;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface TrackingTimelineItemDTO {
  status: string;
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

/**
 * Safe public/citizen tracking DTO.
 * Never includes internal staff notes, `actorUserId`, reporter identity/contact details,
 * exact private coordinates (on public lookup), or private storage keys.
 */
export interface TrackingViewDTO {
  publicReference: string;
  title: string;
  categoryCode: string;
  status: string;
  locationLabel: string;
  submittedAt: string;
  updatedAt: string;
  resolutionDescription: string | null;
  resolutionEvidenceCount: number;
  timeline: TrackingTimelineItemDTO[];
  reporterIdentityVisible: false;
  scope: 'OWNER' | 'PUBLIC_TOKEN';
}
