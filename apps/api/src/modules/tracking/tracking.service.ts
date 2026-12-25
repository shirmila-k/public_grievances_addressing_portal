import { generateSecureToken, hashToken, safeEqual } from '../../lib/crypto.js';
import { AppError } from '../../lib/errors.js';
import type { ReportsRepository } from '../reports/reports.repository.js';
import type { ReportRecord } from '../reports/reports.types.js';
import type { TrackingRepository } from './tracking.repository.js';
import type {
  TrackingTimelineItemDTO,
  TrackingViewDTO,
} from './tracking.types.js';

// Private/internal staff event types that MUST NEVER be exposed to citizens or public tracking.
const PRIVATE_EVENT_TYPES = new Set([
  'INTERNAL_NOTE',
  'STAFF_NOTE',
  'MODERATOR_NOTE',
  'IDENTITY_ACCESS',
]);

const DEFAULT_TRACKING_TTL_DAYS = 180;

function toTrackingViewDTO(
  report: ReportRecord,
  scope: 'OWNER' | 'PUBLIC_TOKEN',
): TrackingViewDTO {
  const safeEvents = [...(report.events ?? [])]
    .filter((event) => !PRIVATE_EVENT_TYPES.has(event.eventType))
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  let resolutionDescription: string | null = null;

  const timeline: TrackingTimelineItemDTO[] = safeEvents.map((event) => {
    const status = event.toStatus ?? report.status;
    const isResolution =
      event.eventType === 'RESOLUTION_SUMMARY' || status === 'RESOLVED';
    const isDepartmentResponse = event.eventType === 'DEPARTMENT_RESPONSE';
    const isAssignedOrDept =
      event.eventType === 'ASSIGNED' || status === 'ASSIGNED';

    if (isResolution && event.note) {
      resolutionDescription = event.note;
    }

    return {
      status,
      eventType: event.eventType,
      timestamp: event.createdAt.toISOString(),
      departmentUpdate: isAssignedOrDept ? event.note : null,
      responseMessage: isDepartmentResponse ? event.note : null,
      resolutionDescription: isResolution ? event.note : null,
      resolutionEvidence:
        isResolution && event.eventType === 'RESOLUTION_SUMMARY' && report.evidence
          ? report.evidence
              .filter((ev) => ev.moderationStatus === 'APPROVED')
              .map((ev) => ({
                label: ev.originalFilename,
                mimeType: ev.mimeType,
              }))
          : [],
    };
  });

  const approvedResolutionEvidenceCount = timeline.reduce(
    (sum, item) => sum + item.resolutionEvidence.length,
    0,
  );

  return {
    publicReference: report.publicReference,
    title: report.title,
    categoryCode: report.categoryCode,
    status: report.status,
    locationLabel: `${report.locationText} (area level)`,
    submittedAt: report.createdAt.toISOString(),
    updatedAt: report.updatedAt.toISOString(),
    resolutionDescription,
    resolutionEvidenceCount: approvedResolutionEvidenceCount,
    timeline,
    reporterIdentityVisible: false,
    scope,
  };
}

export class TrackingService {
  private readonly reportsRepo: ReportsRepository;
  private readonly trackingRepo: TrackingRepository;

  constructor(reportsRepo: ReportsRepository, trackingRepo: TrackingRepository) {
    this.reportsRepo = reportsRepo;
    this.trackingRepo = trackingRepo;
  }

  /**
   * Generates a high-entropy tracking token, revokes prior tokens for the report,
   * stores ONLY the SHA-256 hash, and returns the raw token ONCE.
   */
  async issueTrackingTokenForReport(
    reportId: string,
  ): Promise<{ trackingToken: string; expiresAt: string }> {
    const now = new Date();
    const rawToken = generateSecureToken(24); // 192 bits of entropy
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(
      now.getTime() + DEFAULT_TRACKING_TTL_DAYS * 24 * 60 * 60 * 1000,
    );

    await this.trackingRepo.revokeActiveCredentialsForReport(reportId, now);
    await this.trackingRepo.createCredential({
      reportId,
      tokenHash,
      expiresAt,
    });

    return {
      trackingToken: rawToken,
      expiresAt: expiresAt.toISOString(),
    };
  }

  async regenerateTokenForOwner(params: {
    publicReference: string;
    reporterUserId: string;
  }): Promise<{ publicReference: string; trackingToken: string; expiresAt: string }> {
    const report = await this.reportsRepo.findReportByReferenceForOwner(
      params.publicReference,
      params.reporterUserId,
    );
    if (!report) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found.');
    }

    const issued = await this.issueTrackingTokenForReport(report.id);
    return {
      publicReference: report.publicReference,
      ...issued,
    };
  }

  async getOwnerTrackingView(params: {
    publicReference: string;
    reporterUserId: string;
  }): Promise<TrackingViewDTO> {
    const report = await this.reportsRepo.findReportByReferenceForOwner(
      params.publicReference,
      params.reporterUserId,
    );
    if (!report) {
      throw new AppError(404, 'TRACKING_NOT_FOUND', 'Complaint not found.');
    }
    return toTrackingViewDTO(report, 'OWNER');
  }

  async lookupByPublicToken(params: {
    publicReference: string;
    trackingToken: string;
  }): Promise<TrackingViewDTO> {
    const tokenHash = hashToken(params.trackingToken);
    const found = await this.trackingRepo.findActiveCredentialByHash(tokenHash);
    const now = Date.now();

    if (
      !found ||
      found.credential.revokedAt !== null ||
      (found.credential.expiresAt && found.credential.expiresAt.getTime() <= now) ||
      !safeEqual(found.report.publicReference.toUpperCase(), params.publicReference.toUpperCase())
    ) {
      // Generic 404 prevents disclosing whether a reference exists
      throw new AppError(
        404,
        'TRACKING_NOT_FOUND',
        'No active complaint matched the provided reference and tracking token.',
      );
    }

    return toTrackingViewDTO(found.report, 'PUBLIC_TOKEN');
  }
}
