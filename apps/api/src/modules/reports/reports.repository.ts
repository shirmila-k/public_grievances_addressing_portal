import type { PrismaClient } from '@prisma/client';
import type { EvidenceRecord, ReportRecord } from './reports.types.js';

export interface CreateReportEvidenceInput {
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
}

export interface CreateReportRecordInput {
  publicReference: string;
  reporterUserId: string;
  categoryCode: string;
  title: string;
  description: string;
  additionalNotes?: string;
  locationText: string;
  latitude: number;
  longitude: number;
  confidentialityMode: 'NORMAL' | 'CONFIDENTIAL';
  socialMediaUrl?: string;
  evidence: CreateReportEvidenceInput[];
}

export interface EvidenceWithOwner {
  evidence: EvidenceRecord;
  reporterUserId: string;
}

export interface ReportsRepository {
  createReport(data: CreateReportRecordInput): Promise<ReportRecord>;
  findReportsByReporter(reporterUserId: string): Promise<ReportRecord[]>;
  findReportByReferenceForOwner(
    publicReference: string,
    reporterUserId: string,
  ): Promise<ReportRecord | null>;
  updateConfidentialityForOwner(
    publicReference: string,
    reporterUserId: string,
    confidentialityMode: 'NORMAL' | 'CONFIDENTIAL',
  ): Promise<ReportRecord | null>;
  findEvidenceByIdWithOwner(evidenceId: string): Promise<EvidenceWithOwner | null>;
}

/**
 * Production PostgreSQL repository powered by Prisma ORM.
 */
export class PrismaReportsRepository implements ReportsRepository {
  private readonly db: PrismaClient;

  constructor(db: PrismaClient) {
    this.db = db;
  }

  async createReport(data: CreateReportRecordInput): Promise<ReportRecord> {
    return this.db.$transaction(async (tx) => {
      const created = await tx.report.create({
        data: {
          publicReference: data.publicReference,
          reporterUserId: data.reporterUserId,
          categoryCode: data.categoryCode,
          title: data.title,
          description: data.description,
          additionalNotes: data.additionalNotes ?? null,
          locationText: data.locationText,
          latitude: data.latitude,
          longitude: data.longitude,
          confidentialityMode: data.confidentialityMode,
          status: 'SUBMITTED',
          reporterPrivate: {
            create: {
              confidentialityMode: data.confidentialityMode,
              consentToContact: true,
            },
          },
          events: {
            create: {
              actorUserId: data.reporterUserId,
              eventType: 'SUBMITTED',
              fromStatus: null,
              toStatus: 'SUBMITTED',
              note: 'Report received by CivicSignal.',
            },
          },
          ...(data.socialMediaUrl
            ? {
                links: {
                  create: {
                    url: data.socialMediaUrl,
                    reviewStatus: 'PENDING',
                  },
                },
              }
            : {}),
          ...(data.evidence.length > 0
            ? {
                evidence: {
                  create: data.evidence.map((file) => ({
                    storageKey: file.storageKey,
                    originalFilename: file.originalFilename,
                    mimeType: file.mimeType,
                    sizeBytes: file.sizeBytes,
                    sha256: file.sha256,
                    moderationStatus: 'PENDING',
                  })),
                },
              }
            : {}),
        },
        include: {
          evidence: true,
        },
      });

      return created;
    });
  }

  async findReportsByReporter(reporterUserId: string): Promise<ReportRecord[]> {
    return this.db.report.findMany({
      where: { reporterUserId },
      include: { evidence: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findReportByReferenceForOwner(
    publicReference: string,
    reporterUserId: string,
  ): Promise<ReportRecord | null> {
    return this.db.report.findFirst({
      where: {
        publicReference,
        reporterUserId,
      },
      include: { evidence: true },
    });
  }

  async updateConfidentialityForOwner(
    publicReference: string,
    reporterUserId: string,
    confidentialityMode: 'NORMAL' | 'CONFIDENTIAL',
  ): Promise<ReportRecord | null> {
    const existing = await this.findReportByReferenceForOwner(
      publicReference,
      reporterUserId,
    );
    if (!existing) return null;

    return this.db.$transaction(async (tx) => {
      await tx.reporterPrivate.upsert({
        where: { reportId: existing.id },
        update: { confidentialityMode },
        create: {
          reportId: existing.id,
          confidentialityMode,
          consentToContact: true,
        },
      });
      return tx.report.update({
        where: { id: existing.id },
        data: { confidentialityMode },
        include: { evidence: true },
      });
    });
  }

  async findEvidenceByIdWithOwner(evidenceId: string): Promise<EvidenceWithOwner | null> {
    const record = await this.db.evidence.findUnique({
      where: { id: evidenceId },
      include: {
        report: {
          select: { reporterUserId: true },
        },
      },
    });
    if (!record) return null;
    const { report, ...evidence } = record;
    return {
      evidence,
      reporterUserId: report.reporterUserId,
    };
  }
}
