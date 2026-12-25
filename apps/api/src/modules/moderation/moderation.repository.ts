import type { PrismaClient } from '@prisma/client';
import type { ModerationStatus } from '../../contracts/enums.js';
import type {
  ModerationQueueEvidenceItem,
  ModerationQueueReportItem,
} from './moderation.types.js';

export interface ModerationRepository {
  listQueue(): Promise<{
    reports: ModerationQueueReportItem[];
    evidence: ModerationQueueEvidenceItem[];
  }>;
  findReportById(id: string): Promise<ModerationQueueReportItem | null>;
  findEvidenceById(id: string): Promise<ModerationQueueEvidenceItem | null>;
  moderateReport(params: {
    reportId: string;
    actorUserId: string;
    isFlagged: boolean;
    moderationStatus: ModerationStatus;
    reason: string;
  }): Promise<ModerationQueueReportItem>;
  moderateEvidence(params: {
    evidenceId: string;
    reportId: string;
    actorUserId: string;
    moderationStatus: 'APPROVED' | 'REJECTED';
    reason: string;
  }): Promise<ModerationQueueEvidenceItem>;
}

export class PrismaModerationRepository implements ModerationRepository {
  private readonly db: PrismaClient;

  constructor(db: PrismaClient) {
    this.db = db;
  }

  async listQueue(): Promise<{
    reports: ModerationQueueReportItem[];
    evidence: ModerationQueueEvidenceItem[];
  }> {
    const [reports, evidence] = await this.db.$transaction([
      this.db.report.findMany({
        where: {
          OR: [{ isFlagged: true }, { moderationStatus: 'PENDING' }],
        },
        select: {
          id: true,
          publicReference: true,
          title: true,
          status: true,
          isFlagged: true,
          moderationStatus: true,
          moderationReason: true,
          createdAt: true,
        },
        orderBy: [{ isFlagged: 'desc' }, { createdAt: 'desc' }],
        take: 100,
      }),
      this.db.evidence.findMany({
        where: { moderationStatus: 'PENDING' },
        select: {
          id: true,
          reportId: true,
          originalFilename: true,
          mimeType: true,
          sizeBytes: true,
          moderationStatus: true,
          moderationReason: true,
          uploadedAt: true,
        },
        orderBy: { uploadedAt: 'asc' },
        take: 100,
      }),
    ]);

    return { reports, evidence };
  }

  async findReportById(id: string): Promise<ModerationQueueReportItem | null> {
    return this.db.report.findUnique({
      where: { id },
      select: {
        id: true,
        publicReference: true,
        title: true,
        status: true,
        isFlagged: true,
        moderationStatus: true,
        moderationReason: true,
        createdAt: true,
      },
    });
  }

  async findEvidenceById(id: string): Promise<ModerationQueueEvidenceItem | null> {
    return this.db.evidence.findUnique({
      where: { id },
      select: {
        id: true,
        reportId: true,
        originalFilename: true,
        mimeType: true,
        sizeBytes: true,
        moderationStatus: true,
        moderationReason: true,
        uploadedAt: true,
      },
    });
  }

  async moderateReport(params: {
    reportId: string;
    actorUserId: string;
    isFlagged: boolean;
    moderationStatus: ModerationStatus;
    reason: string;
  }): Promise<ModerationQueueReportItem> {
    const eventType =
      params.moderationStatus === 'APPROVED'
        ? 'MODERATION_APPROVED'
        : params.moderationStatus === 'REJECTED'
          ? 'MODERATION_REJECTED'
          : 'MODERATION_FLAGGED';

    const [updated] = await this.db.$transaction([
      this.db.report.update({
        where: { id: params.reportId },
        data: {
          isFlagged: params.isFlagged,
          moderationStatus: params.moderationStatus,
          moderationReason: params.reason,
        },
        select: {
          id: true,
          publicReference: true,
          title: true,
          status: true,
          isFlagged: true,
          moderationStatus: true,
          moderationReason: true,
          createdAt: true,
        },
      }),
      this.db.caseEvent.create({
        data: {
          reportId: params.reportId,
          actorUserId: params.actorUserId,
          eventType,
          isPublic: false,
          note: params.reason,
        },
      }),
      this.db.auditLog.create({
        data: {
          actorUserId: params.actorUserId,
          action: eventType,
          resourceType: 'REPORT',
          resourceId: params.reportId,
          reason: params.reason,
          metadata: {
            isFlagged: params.isFlagged,
            moderationStatus: params.moderationStatus,
          },
        },
      }),
    ]);

    return updated;
  }

  async moderateEvidence(params: {
    evidenceId: string;
    reportId: string;
    actorUserId: string;
    moderationStatus: 'APPROVED' | 'REJECTED';
    reason: string;
  }): Promise<ModerationQueueEvidenceItem> {
    const [updated] = await this.db.$transaction([
      this.db.evidence.update({
        where: { id: params.evidenceId },
        data: {
          moderationStatus: params.moderationStatus,
          moderationReason: params.reason,
          moderatedByUserId: params.actorUserId,
          moderatedAt: new Date(),
        },
        select: {
          id: true,
          reportId: true,
          originalFilename: true,
          mimeType: true,
          sizeBytes: true,
          moderationStatus: true,
          moderationReason: true,
          uploadedAt: true,
        },
      }),
      this.db.caseEvent.create({
        data: {
          reportId: params.reportId,
          actorUserId: params.actorUserId,
          eventType: 'EVIDENCE_MODERATED',
          isPublic: false,
          note: params.reason,
        },
      }),
      this.db.auditLog.create({
        data: {
          actorUserId: params.actorUserId,
          action: 'EVIDENCE_MODERATED',
          resourceType: 'EVIDENCE',
          resourceId: params.evidenceId,
          reason: params.reason,
          metadata: {
            reportId: params.reportId,
            moderationStatus: params.moderationStatus,
          },
        },
      }),
    ]);

    return updated;
  }
}
