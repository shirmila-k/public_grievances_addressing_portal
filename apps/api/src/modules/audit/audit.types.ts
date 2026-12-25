export interface AuditLogRecord {
  id: string;
  actorUserId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  reason: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export interface CreateAuditLogData {
  actorUserId: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AuditLogFilters {
  action?: string;
  resourceType?: string;
  resourceId?: string;
  actorUserId?: string;
  from?: Date;
  to?: Date;
  page: number;
  limit: number;
}

export interface AuditLogDTO {
  id: string;
  actorUserId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  reason: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export function toAuditLogDTO(record: AuditLogRecord): AuditLogDTO {
  return {
    id: record.id,
    actorUserId: record.actorUserId,
    action: record.action,
    resourceType: record.resourceType,
    resourceId: record.resourceId,
    reason: record.reason,
    metadata: record.metadata,
    createdAt: record.createdAt.toISOString(),
  };
}
