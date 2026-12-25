import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  EvidenceRecord,
  PaginatedReportsResult,
  ReportRecord,
} from './reports.types.js';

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

export interface ListReportsFilterParams {
  reporterUserId: string;
  page: number;
  pageSize: number;
  status: string;
  search?: string;
}

export interface EvidenceWithOwner {
  evidence: EvidenceRecord;
  reporterUserId: string;
}

export interface ReportsRepository {
  createReport(data: CreateReportRecordInput): Promise<ReportRecord>;
  findReportsByReporter(params: ListReportsFilterParams): Promise<PaginatedReportsResult>;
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
 * Shared human-readable category labels for search matching.
 */
export const CATEGORY_SEARCH_LABELS: Record<string, string> = {
  ROAD_INFRASTRUCTURE: 'road damage',
  WASTE_SANITATION: 'garbage accumulation waste',
  WATER_LEAKAGE: 'water leakage',
  DRAINAGE_PROBLEM: 'drainage problems',
  DRAINAGE_WATER: 'drainage water',
  STREETLIGHT_PUBLIC_FACILITY: 'streetlight problems',
  PUBLIC_SANITATION: 'public sanitation',
  ELECTRICITY_INFRASTRUCTURE: 'electricity public infrastructure',
  PUBLIC_HEALTH_ENVIRONMENT: 'public health environment',
  PUBLIC_SPACE_SAFETY: 'public space safety',
  OTHER: 'other',
};

function matchingCategoryCodes(search: string): string[] {
  const q = search.toLowerCase();
  return Object.entries(CATEGORY_SEARCH_LABELS)
    .filter(([code, label]) => code.toLowerCase().includes(q) || label.includes(q))
    .map(([code]) => code);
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
          events: { orderBy: { createdAt: 'asc' } },
        },
      });

      return created;
    });
  }

  async findReportsByReporter(
    params: ListReportsFilterParams,
  ): Promise<PaginatedReportsResult> {
    const where: Prisma.ReportWhereInput = {
      reporterUserId: params.reporterUserId,
    };

    if (params.status && params.status !== 'ALL') {
      where.status = params.status;
    }

    if (params.search) {
      const categoryHits = matchingCategoryCodes(params.search);
      where.OR = [
        { publicReference: { contains: params.search, mode: 'insensitive' } },
        { title: { contains: params.search, mode: 'insensitive' } },
        ...(categoryHits.length > 0 ? [{ categoryCode: { in: categoryHits } }] : []),
      ];
    }

    const skip = (params.page - 1) * params.pageSize;

    const [total, items] = await this.db.$transaction([
      this.db.report.count({ where }),
      this.db.report.findMany({
        where,
        include: {
          evidence: true,
          events: { orderBy: { createdAt: 'asc' } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: params.pageSize,
      }),
    ]);

    return {
      items,
      total,
      page: params.page,
      pageSize: params.pageSize,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    };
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
      include: {
        evidence: true,
        events: { orderBy: { createdAt: 'asc' } },
      },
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
        include: {
          evidence: true,
          events: { orderBy: { createdAt: 'asc' } },
        },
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
