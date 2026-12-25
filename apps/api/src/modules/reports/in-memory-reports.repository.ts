import crypto from 'node:crypto';
import {
  CATEGORY_SEARCH_LABELS,
  type CreateReportRecordInput,
  type EvidenceWithOwner,
  type ListReportsFilterParams,
  type ReportsRepository,
} from './reports.repository.js';
import type {
  CaseEventRecord,
  EvidenceRecord,
  PaginatedReportsResult,
  ReportRecord,
} from './reports.types.js';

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

    const initialEvent: CaseEventRecord = {
      id: crypto.randomUUID(),
      reportId,
      actorUserId: data.reporterUserId,
      eventType: 'SUBMITTED',
      fromStatus: null,
      toStatus: 'SUBMITTED',
      note: 'Report received by CivicSignal.',
      createdAt: now,
    };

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
      events: [initialEvent],
    };

    this.reports.push(record);
    return record;
  }

  async findReportsByReporter(
    params: ListReportsFilterParams,
  ): Promise<PaginatedReportsResult> {
    let filtered = this.reports.filter((r) => r.reporterUserId === params.reporterUserId);

    if (params.status && params.status !== 'ALL') {
      filtered = filtered.filter((r) => r.status === params.status);
    }

    if (params.search) {
      const q = params.search.toLowerCase();
      filtered = filtered.filter((r) => {
        const label = CATEGORY_SEARCH_LABELS[r.categoryCode] ?? '';
        return (
          r.publicReference.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.categoryCode.toLowerCase().includes(q) ||
          label.includes(q)
        );
      });
    }

    filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const total = filtered.length;
    const start = (params.page - 1) * params.pageSize;
    const items = filtered.slice(start, start + params.pageSize);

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
