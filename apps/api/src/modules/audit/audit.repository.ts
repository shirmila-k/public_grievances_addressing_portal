import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  AuditLogFilters,
  AuditLogRecord,
  CreateAuditLogData,
} from './audit.types.js';

/**
 * Append-only audit repository interface.
 * Intentionally exposes NO update or delete methods.
 */
export interface AuditRepository {
  insert(data: CreateAuditLogData): Promise<AuditLogRecord>;
  list(filters: AuditLogFilters): Promise<{ items: AuditLogRecord[]; total: number }>;
}

function toRecord(row: {
  id: string;
  actorUserId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  reason: string | null;
  metadata: Prisma.JsonValue;
  createdAt: Date;
}): AuditLogRecord {
  const metadata =
    row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
      ? (row.metadata as Record<string, unknown>)
      : {};
  return {
    id: row.id,
    actorUserId: row.actorUserId,
    action: row.action,
    resourceType: row.resourceType,
    resourceId: row.resourceId,
    reason: row.reason,
    metadata,
    createdAt: row.createdAt,
  };
}

export class PrismaAuditRepository implements AuditRepository {
  private readonly db: PrismaClient;

  constructor(db: PrismaClient) {
    this.db = db;
  }

  async insert(data: CreateAuditLogData): Promise<AuditLogRecord> {
    const row = await this.db.auditLog.create({
      data: {
        actorUserId: data.actorUserId,
        action: data.action,
        resourceType: data.resourceType,
        resourceId: data.resourceId ?? null,
        reason: data.reason ?? null,
        metadata: (data.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
    return toRecord(row);
  }

  async list(filters: AuditLogFilters): Promise<{ items: AuditLogRecord[]; total: number }> {
    const where: Prisma.AuditLogWhereInput = {};
    if (filters.action) where.action = filters.action;
    if (filters.resourceType) where.resourceType = filters.resourceType;
    if (filters.resourceId) where.resourceId = filters.resourceId;
    if (filters.actorUserId) where.actorUserId = filters.actorUserId;
    if (filters.from || filters.to) {
      where.createdAt = {
        ...(filters.from ? { gte: filters.from } : {}),
        ...(filters.to ? { lte: filters.to } : {}),
      };
    }

    const skip = (filters.page - 1) * filters.limit;
    const [rows, total] = await this.db.$transaction([
      this.db.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: filters.limit,
      }),
      this.db.auditLog.count({ where }),
    ]);

    return { items: rows.map(toRecord), total };
  }
}
