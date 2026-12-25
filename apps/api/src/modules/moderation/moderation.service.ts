import { AppError } from '../../lib/errors.js';
import type { ModerationRepository } from './moderation.repository.js';
import type { ModerateEvidenceInput, ModerateReportInput } from './moderation.schema.js';
import type { ModerationQueueDTO } from './moderation.types.js';

export class ModerationService {
  private readonly repo: ModerationRepository;

  constructor(repo: ModerationRepository) {
    this.repo = repo;
  }

  async getQueue(): Promise<ModerationQueueDTO> {
    const { reports, evidence } = await this.repo.listQueue();
    return {
      reports: reports.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      })),
      evidence: evidence.map((e) => ({
        ...e,
        sizeBytes: Number(e.sizeBytes),
        uploadedAt: e.uploadedAt.toISOString(),
      })),
    };
  }

  async moderateReport(
    actorUserId: string,
    reportId: string,
    input: ModerateReportInput,
  ) {
    const existing = await this.repo.findReportById(reportId);
    if (!existing) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found.');
    }

    const updated = await this.repo.moderateReport({
      reportId,
      actorUserId,
      isFlagged: input.isFlagged ?? input.moderationStatus === 'PENDING',
      moderationStatus: input.moderationStatus,
      reasonCategory: input.reasonCategory,
      reason: input.reason,
    });

    return {
      ...updated,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  async moderateEvidence(
    actorUserId: string,
    evidenceId: string,
    input: ModerateEvidenceInput,
  ) {
    const existing = await this.repo.findEvidenceById(evidenceId);
    if (!existing) {
      throw new AppError(404, 'EVIDENCE_NOT_FOUND', 'Evidence item not found.');
    }

    const updated = await this.repo.moderateEvidence({
      evidenceId,
      reportId: existing.reportId,
      actorUserId,
      moderationStatus: input.moderationStatus,
      reasonCategory: input.reasonCategory,
      reason: input.reason,
    });

    return {
      ...updated,
      sizeBytes: Number(updated.sizeBytes),
      uploadedAt: updated.uploadedAt.toISOString(),
    };
  }
}
