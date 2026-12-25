import crypto from 'node:crypto';
import type {
  CreateReportRecordInput,
  EvidenceWithOwner,
  ReportsRepository,
} from './reports.repository.js';
import type { EvidenceRecord, ReportRecord } from './reports.types.js';

/**
 * Test-only in-memory repository for Vitest/Supertest tests.
 * Never wired into `src/server.ts`.
 */
export class InMemoryReportsRepository implements ReportsRepository {
  public reports: ReportRecord[] = [];
  public evidence: EvidenceRecord[] = [];
  public links: Array<{ id: string; reportId: string; url: string }> = [];

  async createReport(data: CreateReportRecordInput): Promise<ReportRecord> {
    const now = new Date();
    const reportId = crypto.randomUUID();
    const evidenceRecords: EvidenceRecord[] = data.evidence.map((file) => ({
      id: crypto.randomUUID(),
      reportId,
      storageKey: file.storageKey,
      originalFilename: file.originalFilename,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
      sha256: file.sha256,
      moderationStatus: 'PENDING',
      uploadedAt: now,
    }));

    this.evidence.push(...evidenceRecords);

    if (data.socialMediaUrl) {
      this.links.push({
        id: crypto.randomUUID(),
        reportId,
        url: data.socialMediaUrl,
      });
    }

    const record: ReportRecord = {
      id: reportId,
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
      createdAt: now,
      updatedAt: now,
      evidence: evidenceRecords,
    };

    this.reports.push(record);
    return record;
  }

  async findReportsByReporter(reporterUserId: string): Promise<ReportRecord[]> {
    return this.reports
      .filter((r) => r.reporterUserId === reporterUserId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async findReportByReferenceForOwner(
    publicReference: string,
    reporterUserId: string,
  ): Promise<ReportRecord | null> {
    return (
      this.reports.find(
        (r) => r.publicReference === publicReference && r.reporterUserId === reporterUserId,
      ) ?? null
    );
  }

  async updateConfidentialityForOwner(
    publicReference: string,
    reporterUserId: string,
    confidentialityMode: 'NORMAL' | 'CONFIDENTIAL',
  ): Promise<ReportRecord | null> {
    const report = await this.findReportByReferenceForOwner(
      publicReference,
      reporterUserId,
    );
    if (!report) return null;
    report.confidentialityMode = confidentialityMode;
    report.updatedAt = new Date();
    return report;
  }

  async findEvidenceByIdWithOwner(evidenceId: string): Promise<EvidenceWithOwner | null> {
    const item = this.evidence.find((e) => e.id === evidenceId);
    if (!item) return null;
    const report = this.reports.find((r) => r.id === item.reportId);
    if (!report) return null;
    return { evidence: item, reporterUserId: report.reporterUserId };
  }
}
