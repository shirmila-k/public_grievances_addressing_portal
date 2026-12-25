import crypto from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import type { ReportRecord } from '../reports/reports.types.js';
import type { TrackingCredentialRecord } from './tracking.types.js';

export interface TrackingCredentialWithReport {
  credential: TrackingCredentialRecord;
  report: ReportRecord;
}

export interface TrackingRepository {
  createCredential(params: {
    reportId: string;
    tokenHash: string;
    expiresAt: Date | null;
  }): Promise<TrackingCredentialRecord>;
  revokeActiveCredentialsForReport(reportId: string, revokedAt: Date): Promise<void>;
  findActiveCredentialByHash(
    tokenHash: string,
  ): Promise<TrackingCredentialWithReport | null>;
}

export class PrismaTrackingRepository implements TrackingRepository {
  private readonly db: PrismaClient;

  constructor(db: PrismaClient) {
    this.db = db;
  }

  async createCredential(params: {
    reportId: string;
    tokenHash: string;
    expiresAt: Date | null;
  }): Promise<TrackingCredentialRecord> {
    return this.db.trackingCredential.create({
      data: {
        reportId: params.reportId,
        tokenHash: params.tokenHash,
        expiresAt: params.expiresAt,
      },
    });
  }

  async revokeActiveCredentialsForReport(
    reportId: string,
    revokedAt: Date,
  ): Promise<void> {
    await this.db.trackingCredential.updateMany({
      where: { reportId, revokedAt: null },
      data: { revokedAt },
    });
  }

  async findActiveCredentialByHash(
    tokenHash: string,
  ): Promise<TrackingCredentialWithReport | null> {
    const record = await this.db.trackingCredential.findUnique({
      where: { tokenHash },
      include: {
        report: {
          include: {
            evidence: true,
            events: { orderBy: { createdAt: 'asc' } },
          },
        },
      },
    });
    if (!record) return null;
    const { report, ...credential } = record;
    return { credential, report };
  }
}

/**
 * Test-only in-memory tracking credential store.
 */
export class InMemoryTrackingRepository implements TrackingRepository {
  public credentials: TrackingCredentialRecord[] = [];
  private readonly getReportById: (id: string) => ReportRecord | undefined;

  constructor(getReportById: (id: string) => ReportRecord | undefined) {
    this.getReportById = getReportById;
  }

  async createCredential(params: {
    reportId: string;
    tokenHash: string;
    expiresAt: Date | null;
  }): Promise<TrackingCredentialRecord> {
    const record: TrackingCredentialRecord = {
      id: crypto.randomUUID(),
      reportId: params.reportId,
      tokenHash: params.tokenHash,
      expiresAt: params.expiresAt,
      revokedAt: null,
      createdAt: new Date(),
    };
    this.credentials.push(record);
    return record;
  }

  async revokeActiveCredentialsForReport(
    reportId: string,
    revokedAt: Date,
  ): Promise<void> {
    for (const cred of this.credentials) {
      if (cred.reportId === reportId && !cred.revokedAt) {
        cred.revokedAt = revokedAt;
      }
    }
  }

  async findActiveCredentialByHash(
    tokenHash: string,
  ): Promise<TrackingCredentialWithReport | null> {
    const credential = this.credentials.find((c) => c.tokenHash === tokenHash);
    if (!credential) return null;
    const report = this.getReportById(credential.reportId);
    if (!report) return null;
    return { credential, report };
  }
}
