import type { ReportStatus, UserRole } from '../../contracts/enums.js';

export interface AllowedTransitionOption {
  toStatus: ReportStatus;
  noteRequired: boolean;
  isSensitive: boolean;
  noteLabel: string;
}

/**
 * Authoritative case status transition matrix owned by Developer B.
 * Enforced strictly in the backend service layer.
 *
 * Core lifecycle:
 *   SUBMITTED -> TRIAGE -> UNDER_REVIEW -> ASSIGNED -> IN_PROGRESS -> RESOLVED
 *
 * Alternative transitions:
 *   SUBMITTED -> REJECTED
 *   TRIAGE -> NEEDS_INFORMATION -> UNDER_REVIEW
 *   ASSIGNED -> NEEDS_INFORMATION
 *   IN_PROGRESS -> ESCALATED
 *   RESOLVED -> REOPENED
 *   (plus operational triage/escalation paths already agreed in Phase 0/1)
 */
export const ALLOWED_STATUS_TRANSITIONS: Record<ReportStatus, readonly ReportStatus[]> = {
  SUBMITTED: ['TRIAGE', 'REJECTED'],
  TRIAGE: ['UNDER_REVIEW', 'NEEDS_INFORMATION', 'REJECTED'],
  UNDER_REVIEW: ['ASSIGNED', 'NEEDS_INFORMATION', 'ESCALATED', 'REJECTED'],
  ASSIGNED: ['IN_PROGRESS', 'NEEDS_INFORMATION', 'ESCALATED'],
  IN_PROGRESS: ['RESOLVED', 'ESCALATED', 'NEEDS_INFORMATION'],
  NEEDS_INFORMATION: ['UNDER_REVIEW'],
  ESCALATED: ['ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'],
  RESOLVED: ['REOPENED'],
  REJECTED: [],
  REOPENED: ['UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS'],
};

const REQUIRES_NOTE_TARGET_STATUSES = new Set<ReportStatus>([
  'NEEDS_INFORMATION',
  'ESCALATED',
  'RESOLVED',
  'REJECTED',
  'REOPENED',
]);

const SENSITIVE_TARGET_STATUSES = new Set<ReportStatus>([
  'RESOLVED',
  'REJECTED',
  'ESCALATED',
  'REOPENED',
]);

const NOTE_LABELS: Partial<Record<ReportStatus, string>> = {
  NEEDS_INFORMATION: 'Clarification request message (required)',
  ESCALATED: 'Escalation explanation (required)',
  RESOLVED: 'Resolution summary (required)',
  REJECTED: 'Rejection reason (required)',
  REOPENED: 'Reason for reopening (required)',
};

export function isTransitionAllowed(from: ReportStatus, to: ReportStatus): boolean {
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to);
}

export function isNoteRequiredForStatus(to: ReportStatus): boolean {
  return REQUIRES_NOTE_TARGET_STATUSES.has(to);
}

export function isSensitiveStatus(to: ReportStatus): boolean {
  return SENSITIVE_TARGET_STATUSES.has(to);
}

export function isRoleAllowedForTransition(
  from: ReportStatus,
  to: ReportStatus,
  roles: UserRole[],
): boolean {
  // Reopening a resolved case or acting on an escalated case requires MODERATOR or ADMIN.
  if (to === 'REOPENED' || from === 'ESCALATED') {
    return roles.includes('MODERATOR') || roles.includes('ADMIN');
  }
  return roles.includes('REVIEWER') || roles.includes('ADMIN');
}

export function getAllowedTransitionOptions(
  from: ReportStatus,
  roles: UserRole[],
): AllowedTransitionOption[] {
  return ALLOWED_STATUS_TRANSITIONS[from]
    .filter((to) => isRoleAllowedForTransition(from, to, roles))
    .map((toStatus) => ({
      toStatus,
      noteRequired: isNoteRequiredForStatus(toStatus),
      isSensitive: isSensitiveStatus(toStatus),
      noteLabel: NOTE_LABELS[toStatus] ?? 'Optional status update note',
    }));
}
