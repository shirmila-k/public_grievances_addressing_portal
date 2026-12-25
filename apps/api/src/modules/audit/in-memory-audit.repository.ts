import crypto from 'node:crypto';
import type { AuditRepository } from './audit.repository.js';
import type {
  AuditLogFilters,
  AuditLogRecord,
  CreateAuditLogData,
} from './audit.types.js';

export class InMemoryAuditRepository implements AuditRepository {
  public logs: AuditLogRecord[] = [];

  async insert(data: CreateAuditLogData): Promise<AuditLogRecord> {
    const record: AuditLogRecord = {
      id: crypto.randomUUID(),
      actorUserId: data.actorUserId,
      action: data.action,
      resourceType: data.resourceType,
      resourceId: data.resourceId ?? null,
      reason: data.reason ?? null,
      metadata: data.metadata ? structuredClone(data.metadata) : {},
      createdAt: new Date(),
    };
    this.logs.push(record);
    return record;
  }

  async list(filters: AuditLogFilters): Promise<{ items: AuditLogRecord[]; total: number }> {
    const filtered = this.logs
      .filter((log) => {
        if (filters.action && log.action !== filters.action) return false;
        if (filters.resourceType && log.resourceType !== filters.resourceType) return false;
        if (filters.resourceId && log.resourceId !== filters.resourceId) return false;
        if (filters.actorUserId && log.actorUserId !== filters.actorUserId) return false;
        if (filters.from && log.createdAt < filters.from) return false;
        if (filters.to && log.createdAt > filters.to) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const start = (filters.page - 1) * filters.limit;
    return {
      items: filtered.slice(start, start + filters.limit),
      total: filtered.length,
    };
  }
}
