import { sanitizeMetadata } from '../../lib/logger.js';
import type { AuditRepository } from './audit.repository.js';
import type { AuditLogQuery } from './audit.schema.js';
import { type AuditLogDTO, type CreateAuditLogData, toAuditLogDTO } from './audit.types.js';

export class AuditService {
  private readonly repo: AuditRepository;

  constructor(repo: AuditRepository) {
    this.repo = repo;
  }

  /**
   * Records an append-only audit entry after redacting passwords, tokens,
   * cookies, emails, phones, and other sensitive fields from metadata.
   */
  async record(data: CreateAuditLogData): Promise<AuditLogDTO> {
    const safeMetadata = sanitizeMetadata(data.metadata);
    const saved = await this.repo.insert({
      actorUserId: data.actorUserId,
      action: data.action,
      resourceType: data.resourceType,
      resourceId: data.resourceId ?? null,
      reason: data.reason ? data.reason.trim() : null,
      metadata: safeMetadata,
    });
    return toAuditLogDTO(saved);
  }

  async listLogs(query: AuditLogQuery): Promise<{
    items: AuditLogDTO[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const { items, total } = await this.repo.list({
      action: query.action,
      resourceType: query.resourceType,
      resourceId: query.resourceId,
      actorUserId: query.actorUserId,
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
      page: query.page,
      limit: query.limit,
    });

    return {
      items: items.map(toAuditLogDTO),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }
}
