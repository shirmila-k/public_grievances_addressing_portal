import crypto from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import type {
  AuditAction,
  AuditEventInput,
  AuditEventRecord,
  AuditRepository,
} from './privacy.service.js';

export class PrismaAuditRepository implements AuditRepository {
  private readonly db: PrismaClient;

  constructor(db: PrismaClient) {
    this.db = db;
  }

  async record(event: AuditEventInput): Promise<AuditEventRecord> {
    const created = await this.db.auditLog.create({
      data: {
        actorUserId: event.actorUserId,
        action: event.action,
        resourceType: event.resourceType,
        resourceId: event.resourceId,
        reason: event.reason ?? null,
        metadata: event.metadata,
      },
    });
    return {
      id: created.id,
      actorUserId: created.actorUserId,
      action: created.action as AuditAction,
      resourceType: created.resourceType as 'REPORT' | 'EVIDENCE' | 'USER',
      resourceId: created.resourceId,
      reason: created.reason,
      metadata: (created.metadata as Record<string, string | number | boolean> | null) ?? null,
      createdAt: created.createdAt,
    };
  }

  async findByResource(
    resourceType: 'REPORT' | 'EVIDENCE' | 'USER',
    resourceId: string,
  ): Promise<AuditEventRecord[]> {
    const rows = await this.db.auditLog.findMany({
      where: { resourceType, resourceId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => ({
      id: row.id,
      actorUserId: row.actorUserId,
      action: row.action as AuditAction,
      resourceType: row.resourceType as 'REPORT' | 'EVIDENCE' | 'USER',
      resourceId: row.resourceId,
      reason: row.reason,
      metadata: (row.metadata as Record<string, string | number | boolean> | null) ?? null,
      createdAt: row.createdAt,
    }));
  }
}

/**
 * Test-only in-memory audit repository.
 */
export class InMemoryAuditRepository implements AuditRepository {
  public events: AuditEventRecord[] = [];

  async record(event: AuditEventInput): Promise<AuditEventRecord> {
    const record: AuditEventRecord = {
      id: crypto.randomUUID(),
      actorUserId: event.actorUserId,
      action: event.action,
      resourceType: event.resourceType,
      resourceId: event.resourceId,
      reason: event.reason ?? null,
      metadata: event.metadata ?? null,
      createdAt: new Date(),
    };
    this.events.push(record);
    return record;
  }

  async findByResource(
    resourceType: 'REPORT' | 'EVIDENCE' | 'USER',
    resourceId: string,
  ): Promise<AuditEventRecord[]> {
    return this.events
      .filter((e) => e.resourceType === resourceType && e.resourceId === resourceId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
}
