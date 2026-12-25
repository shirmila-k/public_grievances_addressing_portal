import { AppError } from '../../lib/errors.js';

export type AuditAction =
  | 'CONFIDENTIALITY_UPDATED'
  | 'REPORTER_IDENTITY_VIEWED'
  | 'REPORTER_IDENTITY_ACCESS_DENIED'
  | 'EVIDENCE_ACCESS_LINK_ISSUED';

export interface AuditEventRecord {
  id: string;
  actorUserId: string | null;
  action: AuditAction;
  resourceType: 'REPORT' | 'EVIDENCE' | 'USER';
  resourceId: string | null;
  reason: string | null;
  metadata: Record<string, string | number | boolean> | null;
  createdAt: Date;
}

export interface AuditEventInput {
  actorUserId: string | null;
  action: AuditAction;
  resourceType: 'REPORT' | 'EVIDENCE' | 'USER';
  resourceId: string | null;
  reason?: string | null;
  metadata?: Record<string, string | number | boolean>;
}

export interface AuditRepository {
  record(event: AuditEventInput): Promise<AuditEventRecord>;
  findByResource(
    resourceType: 'REPORT' | 'EVIDENCE' | 'USER',
    resourceId: string,
  ): Promise<AuditEventRecord[]>;
}

export const IDENTITY_AUTHORIZED_ROLES = new Set([
  'PRIVACY_OFFICER',
  'IDENTITY_AUTHORIZED_ADMIN',
]);

export interface ActorAccessContext {
  userId: string;
  roles: string[];
}

/**
 * Enforces strict least-privilege access to reporter identity/contact details.
 * Ordinary citizens, standard department reviewers, and unauthorized staff are ALWAYS denied.
 * Every attempt (allowed or denied) is written to the append-only audit log without PII.
 */
export async function assertAuthorizedIdentityAccess(params: {
  actor: ActorAccessContext;
  reportId: string;
  reason: string;
  auditRepo: AuditRepository;
}): Promise<void> {
  const hasPermission = params.actor.roles.some((role) =>
    IDENTITY_AUTHORIZED_ROLES.has(role),
  );

  if (!hasPermission) {
    await params.auditRepo.record({
      actorUserId: params.actor.userId,
      action: 'REPORTER_IDENTITY_ACCESS_DENIED',
      resourceType: 'REPORT',
      resourceId: params.reportId,
      reason: 'Role is not authorized to view reporter identity.',
      metadata: { denied: true },
    });
    throw new AppError(
      403,
      'IDENTITY_ACCESS_FORBIDDEN',
      'You are not authorized to access reporter identity information.',
    );
  }

  const trimmedReason = params.reason.trim();
  if (trimmedReason.length < 10) {
    throw new AppError(
      400,
      'REASON_REQUIRED',
      'A documented reason (at least 10 characters) is required for sensitive identity access.',
    );
  }

  await params.auditRepo.record({
    actorUserId: params.actor.userId,
    action: 'REPORTER_IDENTITY_VIEWED',
    resourceType: 'REPORT',
    resourceId: params.reportId,
    reason: trimmedReason,
    metadata: { allowed: true },
  });
}
