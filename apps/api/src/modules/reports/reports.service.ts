import crypto from 'node:crypto';
import { AppError } from '../../lib/errors.js';
import {
  MAX_EVIDENCE_FILES,
  validateEvidenceFile,
} from '../../lib/file-validation.js';
import {
  type PrivateStorage,
  createSignedEvidenceToken,
  verifySignedEvidenceToken,
} from '../../lib/storage.js';
import { logger } from '../../lib/logger.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { AuditRepository } from '../privacy/privacy.service.js';
import type { TrackingService } from '../tracking/tracking.service.js';
import type {
  CreateReportEvidenceInput,
  ReportsRepository,
} from './reports.repository.js';
import type { CreateReportInput } from './reports.schema.js';
import { toOwnerReportDTO, type OwnerReportDTO } from './reports.serializers.js';
import type {
  CreatedReportDTO,
  EvidenceAccessLinkDTO,
  ReportRecord,
} from './reports.types.js';

// Unambiguous uppercase alphanumeric alphabet (excludes 0, O, 1, I)
const REFERENCE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generatePublicReference(): string {
  const bytes = crypto.randomBytes(8);
  let suffix = '';
  for (let i = 0; i < 8; i += 1) {
    suffix += REFERENCE_ALPHABET[bytes[i] % REFERENCE_ALPHABET.length];
  }
  return `CS-${suffix}`;
}

export interface UploadedEvidenceFile {
  originalname: string;
  buffer: Buffer;
  size: number;
}

export interface ReportPrivacySummaryDTO {
  publicReference: string;
  confidentialityMode: string;
  identityRestricted: boolean;
  identityAccessEvents: Array<{
    action: string;
    occurredAt: string;
  }>;
  notice: string;
}

export class ReportsService {
  private readonly repo: ReportsRepository;
  private readonly storage: PrivateStorage;
  private readonly auditRepo?: AuditRepository;
  private readonly trackingService?: TrackingService;
  private readonly notificationsService?: NotificationsService;

  constructor(
    repo: ReportsRepository,
    storage: PrivateStorage,
    auditRepo?: AuditRepository,
    trackingService?: TrackingService,
    notificationsService?: NotificationsService,
  ) {
    this.repo = repo;
    this.storage = storage;
    this.auditRepo = auditRepo;
    this.trackingService = trackingService;
    this.notificationsService = notificationsService;
  }

  async createReport(params: {
    reporterUserId: string;
    input: CreateReportInput;
    files: UploadedEvidenceFile[];
  }): Promise<CreatedReportDTO> {
    if (params.files.length > MAX_EVIDENCE_FILES) {
      throw new AppError(
        400,
        'TOO_MANY_FILES',
        `You can attach up to ${MAX_EVIDENCE_FILES} evidence files per report.`,
      );
    }

    // 1. Validate EVERY file's real magic bytes and per-type size cap before storing anything
    const validatedFiles = params.files.map((file) => ({
      file,
      ...validateEvidenceFile(file),
    }));

    // 2. Store validated files in private storage outside any public web directory
    const storedObjects: CreateReportEvidenceInput[] = [];
    try {
      for (const item of validatedFiles) {
        const stored = await this.storage.saveObject(
          item.file.buffer,
          item.verified.extension,
        );
        storedObjects.push({
          storageKey: stored.storageKey,
          originalFilename: item.sanitizedFilename,
          mimeType: item.verified.mimeType,
          sizeBytes: stored.sizeBytes,
          sha256: stored.sha256,
        });
      }

      // 3. Persist report + metadata inside a database transaction
      const publicReference = generatePublicReference();
      const created = await this.repo.createReport({
        publicReference,
        reporterUserId: params.reporterUserId,
        categoryCode: params.input.categoryCode,
        title: params.input.title,
        description: params.input.description,
        additionalNotes: params.input.additionalNotes,
        locationText: params.input.locationText,
        latitude: params.input.latitude,
        longitude: params.input.longitude,
        confidentialityMode: params.input.confidentialityMode,
        socialMediaUrl: params.input.socialMediaUrl,
        evidence: storedObjects,
      });

      const issuedToken = this.trackingService
        ? await this.trackingService.issueTrackingTokenForReport(created.id)
        : undefined;

      // Non-blocking notification emission (NFR-024: report must never be lost if notification fails)
      if (this.notificationsService) {
        await this.notificationsService
          .createNotificationForEvent({
            recipientUserId: params.reporterUserId,
            reportReference: created.publicReference,
            eventType: 'COMPLAINT_SUBMITTED',
          })
          .catch(() => {
            logger.warn('Failed to create submission notification');
          });
      }

      return {
        publicReference: created.publicReference,
        status: created.status,
        confidentialityMode: created.confidentialityMode,
        evidenceCount: storedObjects.length,
        submittedAt: created.createdAt.toISOString(),
        message: 'Your report has been received by CivicSignal.',
        ...(issuedToken ? { trackingToken: issuedToken.trackingToken } : {}),
      };
    } catch (error) {
      // Clean up any written private objects if database persistence fails
      await Promise.all(
        storedObjects.map((obj) => this.storage.deleteObject(obj.storageKey)),
      );
      throw error;
    }
  }

  async listReportsForCitizen(params: {
    reporterUserId: string;
    page: number;
    pageSize: number;
    status: string;
    search?: string;
  }): Promise<{
    reports: OwnerReportDTO[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
  }> {
    const result = await this.repo.findReportsByReporter(params);
    return {
      reports: result.items.map(toOwnerReportDTO),
      pagination: {
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
        totalPages: result.totalPages,
      },
    };
  }

  async getReportForOwner(
    publicReference: string,
    reporterUserId: string,
  ): Promise<OwnerReportDTO> {
    const report = await this.repo.findReportByReferenceForOwner(
      publicReference,
      reporterUserId,
    );
    if (!report) {
      // Generic 404 prevents disclosing whether another citizen's reference exists
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found.');
    }
    return toOwnerReportDTO(report);
  }

  async updateConfidentiality(params: {
    publicReference: string;
    reporterUserId: string;
    confidentialityMode: 'NORMAL' | 'CONFIDENTIAL';
  }): Promise<OwnerReportDTO> {
    const updated = await this.repo.updateConfidentialityForOwner(
      params.publicReference,
      params.reporterUserId,
      params.confidentialityMode,
    );
    if (!updated) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found.');
    }

    if (this.auditRepo) {
      await this.auditRepo.record({
        actorUserId: params.reporterUserId,
        action: 'CONFIDENTIALITY_UPDATED',
        resourceType: 'REPORT',
        resourceId: updated.id,
        reason: 'Citizen updated confidentiality preference.',
        metadata: { confidentialityMode: params.confidentialityMode },
      });
    }

    return toOwnerReportDTO(updated);
  }

  async getReportPrivacySummary(
    publicReference: string,
    reporterUserId: string,
  ): Promise<ReportPrivacySummaryDTO> {
    const report = await this.findOwnedReportOrThrow(publicReference, reporterUserId);
    const events = this.auditRepo
      ? await this.auditRepo.findByResource('REPORT', report.id)
      : [];

    const relevantEvents = events
      .filter(
        (event) =>
          event.action === 'REPORTER_IDENTITY_VIEWED' ||
          event.action === 'CONFIDENTIALITY_UPDATED' ||
          event.action === 'EVIDENCE_ACCESS_LINK_ISSUED',
      )
      .map((event) => ({
        action: event.action,
        occurredAt: event.createdAt.toISOString(),
      }));

    return {
      publicReference: report.publicReference,
      confidentialityMode: report.confidentialityMode,
      identityRestricted: true,
      identityAccessEvents: relevantEvents,
      notice:
        report.confidentialityMode === 'CONFIDENTIAL'
          ? 'Confidential handling is requested. Identity access is restricted to specially authorized roles and audited. This does not guarantee complete anonymity.'
          : 'Normal reporting keeps contact information hidden from public views and ordinary reviewers.',
    };
  }

  async createEvidenceAccessLink(params: {
    publicReference: string;
    evidenceId: string;
    userId: string;
  }): Promise<EvidenceAccessLinkDTO> {
    const report = await this.findOwnedReportOrThrow(params.publicReference, params.userId);

    const evidence = report.evidence?.find((item) => item.id === params.evidenceId);
    if (!evidence) {
      throw new AppError(404, 'EVIDENCE_NOT_FOUND', 'Evidence file not found.');
    }

    const { expires, signature } = createSignedEvidenceToken(evidence.id, params.userId);
    const accessUrl = `/api/v1/evidence/access/${encodeURIComponent(evidence.id)}?expires=${expires}&sig=${encodeURIComponent(signature)}`;

    if (this.auditRepo) {
      await this.auditRepo.record({
        actorUserId: params.userId,
        action: 'EVIDENCE_ACCESS_LINK_ISSUED',
        resourceType: 'REPORT',
        resourceId: report.id,
        reason: 'Authorized owner generated short-lived evidence access link.',
        metadata: { ttlSeconds: 300 },
      });
    }

    return {
      evidenceId: evidence.id,
      originalFilename: evidence.originalFilename,
      mimeType: evidence.mimeType,
      sizeBytes: evidence.sizeBytes,
      accessUrl,
      expiresAt: new Date(expires * 1000).toISOString(),
    };
  }

  async readAuthorizedEvidence(params: {
    evidenceId: string;
    userId: string;
    expires: number;
    signature: string;
  }): Promise<{ buffer: Buffer; mimeType: string; originalFilename: string }> {
    const valid = verifySignedEvidenceToken({
      evidenceId: params.evidenceId,
      userId: params.userId,
      expires: params.expires,
      signature: params.signature,
    });

    if (!valid) {
      throw new AppError(
        403,
        'INVALID_OR_EXPIRED_LINK',
        'This evidence access link is invalid or has expired.',
      );
    }

    const found = await this.repo.findEvidenceByIdWithOwner(params.evidenceId);
    if (!found || found.reporterUserId !== params.userId) {
      throw new AppError(404, 'EVIDENCE_NOT_FOUND', 'Evidence file not found.');
    }

    const buffer = await this.storage.readObject(found.evidence.storageKey);

    return {
      buffer,
      mimeType: found.evidence.mimeType,
      originalFilename: found.evidence.originalFilename,
    };
  }

  private async findOwnedReportOrThrow(
    publicReference: string,
    userId: string,
  ): Promise<ReportRecord> {
    const report = await this.repo.findReportByReferenceForOwner(publicReference, userId);
    if (!report) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found.');
    }
    return report;
  }
}
