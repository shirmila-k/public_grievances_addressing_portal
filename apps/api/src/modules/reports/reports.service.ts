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
import type {
  CreateReportEvidenceInput,
  ReportsRepository,
} from './reports.repository.js';
import type { CreateReportInput } from './reports.schema.js';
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

export class ReportsService {
  private readonly repo: ReportsRepository;
  private readonly storage: PrivateStorage;

  constructor(repo: ReportsRepository, storage: PrivateStorage) {
    this.repo = repo;
    this.storage = storage;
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

      return {
        publicReference: created.publicReference,
        status: created.status,
        confidentialityMode: created.confidentialityMode,
        evidenceCount: storedObjects.length,
        submittedAt: created.createdAt.toISOString(),
        message: 'Your report has been received by CivicSignal.',
      };
    } catch (error) {
      // Clean up any written private objects if database persistence fails
      await Promise.all(
        storedObjects.map((obj) => this.storage.deleteObject(obj.storageKey)),
      );
      throw error;
    }
  }

  async listReportsForCitizen(reporterUserId: string): Promise<ReportRecord[]> {
    return this.repo.findReportsByReporter(reporterUserId);
  }

  async createEvidenceAccessLink(params: {
    publicReference: string;
    evidenceId: string;
    userId: string;
  }): Promise<EvidenceAccessLinkDTO> {
    const report = await this.repo.findReportByReferenceForOwner(
      params.publicReference,
      params.userId,
    );
    if (!report) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found.');
    }

    const evidence = report.evidence?.find((item) => item.id === params.evidenceId);
    if (!evidence) {
      throw new AppError(404, 'EVIDENCE_NOT_FOUND', 'Evidence file not found.');
    }

    const { expires, signature } = createSignedEvidenceToken(evidence.id, params.userId);
    const accessUrl = `/api/v1/evidence/access/${encodeURIComponent(evidence.id)}?expires=${expires}&sig=${encodeURIComponent(signature)}`;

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
}
