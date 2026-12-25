import crypto from 'node:crypto';
import type { ModerationStatus } from '../../contracts/enums.js';
import type { InMemoryAuditRepository } from '../audit/in-memory-audit.repository.js';
import type { InMemoryCasesRepository } from '../cases/in-memory-cases.repository.js';
import type { ModerationRepository } from './moderation.repository.js';
import type {
  ModerationQueueEvidenceItem,
  ModerationQueueReportItem,
  ModerationReasonCategory,
} from './moderation.types.js';

export class InMemoryModerationRepository implements ModerationRepository {
  private readonly casesRepo: InMemoryCasesRepository;
  private readonly auditRepo: InMemoryAuditRepository;
  private evidenceReasons = new Map<string, string>();
  private reportReasons = new Map<string, string>();

  constructor(
    casesRepo: InMemoryCasesRepository,
    auditRepo: InMemoryAuditRepository,
  ) {
    this.casesRepo = casesRepo;
    this.auditRepo = auditRepo;
  }

  async listQueue(): Promise<{
    reports: ModerationQueueReportItem[];
    evidence: ModerationQueueEvidenceItem[];
  }> {
    const reports = this.casesRepo.reports
      .filter((r) => r.isFlagged || r.moderationStatus === 'PENDING')
      .map((r) => ({
        id: r.id,
        publicReference: r.publicReference,
        title: r.title,
        description: r.description,
        categoryName: r.categoryName,
        status: r.status,
        isFlagged: r.isFlagged,
        moderationStatus: r.moderationStatus,
        moderationReason: this.reportReasons.get(r.id) ?? null,
        createdAt: r.createdAt,
      }));

    const evidence = this.casesRepo.evidence
      .filter((e) => e.moderationStatus === 'PENDING')
      .map((e) => ({
        id: e.id,
        reportId: e.reportId,
        originalFilename: e.originalFilename,
        mimeType: e.mimeType,
        sizeBytes: e.sizeBytes,
        moderationStatus: e.moderationStatus,
        moderationReason: this.evidenceReasons.get(e.id) ?? null,
        uploadedAt: e.uploadedAt,
      }));

    return { reports, evidence };
  }

  async findReportById(id: string): Promise<ModerationQueueReportItem | null> {
    const r = this.casesRepo.reports.find((item) => item.id === id);
    if (!r) return null;
    return {
      id: r.id,
      publicReference: r.publicReference,
      title: r.title,
      description: r.description,
      categoryName: r.categoryName,
      status: r.status,
      isFlagged: r.isFlagged,
      moderationStatus: r.moderationStatus,
      moderationReason: this.reportReasons.get(r.id) ?? null,
      createdAt: r.createdAt,
    };
  }

  async findEvidenceById(id: string): Promise<ModerationQueueEvidenceItem | null> {
    const e = this.casesRepo.evidence.find((item) => item.id === id);
    if (!e) return null;
    return {
      id: e.id,
      reportId: e.reportId,
      originalFilename: e.originalFilename,
      mimeType: e.mimeType,
      sizeBytes: e.sizeBytes,
      moderationStatus: e.moderationStatus,
      moderationReason: this.evidenceReasons.get(e.id) ?? null,
      uploadedAt: e.uploadedAt,
    };
  }

  async moderateReport(params: {
    reportId: string;
    actorUserId: string;
    isFlagged: boolean;
    moderationStatus: ModerationStatus;
    reasonCategory?: ModerationReasonCategory;
    reason: string;
  }): Promise<ModerationQueueReportItem> {
    const r = this.casesRepo.reports.find((item) => item.id === params.reportId);
    if (!r) throw new Error('Report not found');
    r.isFlagged = params.isFlagged;
    r.moderationStatus = params.moderationStatus;
    this.reportReasons.set(r.id, params.reason);

    const eventType =
      params.moderationStatus === 'APPROVED'
        ? 'MODERATION_APPROVED'
        : params.moderationStatus === 'REJECTED'
          ? 'MODERATION_REJECTED'
          : 'MODERATION_FLAGGED';

    this.casesRepo.events.push({
      id: crypto.randomUUID(),
      reportId: r.id,
      actorUserId: params.actorUserId,
      eventType,
      fromStatus: null,
      toStatus: null,
      isPublic: false,
      note: params.reasonCategory
        ? `[${params.reasonCategory}] ${params.reason}`
        : params.reason,
      createdAt: new Date(),
    });

    await this.auditRepo.insert({
      actorUserId: params.actorUserId,
      action: eventType,
      resourceType: 'REPORT',
      resourceId: r.id,
      reason: params.reason,
      metadata: {
        isFlagged: params.isFlagged,
        moderationStatus: params.moderationStatus,
        ...(params.reasonCategory ? { reasonCategory: params.reasonCategory } : {}),
      },
    });

    return (await this.findReportById(r.id))!;
  }

  async moderateEvidence(params: {
    evidenceId: string;
    reportId: string;
    actorUserId: string;
    moderationStatus: 'APPROVED' | 'REJECTED';
    reasonCategory?: ModerationReasonCategory;
    reason: string;
  }): Promise<ModerationQueueEvidenceItem> {
    const e = this.casesRepo.evidence.find((item) => item.id === params.evidenceId);
    if (!e) throw new Error('Evidence not found');
    e.moderationStatus = params.moderationStatus;
    this.evidenceReasons.set(e.id, params.reason);

    this.casesRepo.events.push({
      id: crypto.randomUUID(),
      reportId: params.reportId,
      actorUserId: params.actorUserId,
      eventType: 'EVIDENCE_MODERATED',
      fromStatus: null,
      toStatus: null,
      isPublic: false,
      note: params.reasonCategory
        ? `[${params.reasonCategory}] ${params.reason}`
        : params.reason,
      createdAt: new Date(),
    });

    await this.auditRepo.insert({
      actorUserId: params.actorUserId,
      action: 'EVIDENCE_MODERATED',
      resourceType: 'EVIDENCE',
      resourceId: e.id,
      reason: params.reason,
      metadata: {
        reportId: params.reportId,
        moderationStatus: params.moderationStatus,
        ...(params.reasonCategory ? { reasonCategory: params.reasonCategory } : {}),
      },
    });

    return (await this.findEvidenceById(e.id))!;
  }
}
