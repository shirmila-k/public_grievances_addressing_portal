import type {
  ModerationStatus,
  Priority,
  ReportCategory,
  ReportStatus,
} from './common';

export type StaffRole = 'REVIEWER' | 'MODERATOR' | 'ADMIN';

export interface StaffRoleAssignment {
  id: string;
  role: StaffRole;
  departmentId: string | null;
  departmentName: string | null;
  departmentIsActive: boolean | null;
}

export interface StaffContextInfo {
  userId: string;
  roles: StaffRole[];
  assignments: StaffRoleAssignment[];
  scopedDepartmentIds: string[];
  hasGlobalAdminAccess: boolean;
  hasGlobalModeratorAccess: boolean;
  hasGlobalCaseAccess: boolean;
}

export interface StaffIdentity {
  user: {
    id: string;
    displayName: string;
    email: string;
  };
  staff: StaffContextInfo;
}

export interface StaffDepartment {
  id: string;
  name: string;
  jurisdictionCode: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface StaffCategory {
  id: string;
  code: ReportCategory | string;
  name: string;
  description: string;
  isActive: boolean;
}

export interface AdminRoutingRule {
  id: string;
  categoryId: string;
  categoryCode: string | null;
  categoryName: string | null;
  departmentId: string;
  departmentName: string | null;
  jurisdictionCode: string | null;
  priorityOverride: Priority | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RoutingSuggestion {
  matched: boolean;
  fallbackToTriage: boolean;
  ruleId: string | null;
  departmentId: string | null;
  departmentName: string | null;
  jurisdictionCode: string | null;
  priorityOverride: Priority | null;
}

export interface AdminStaffRoleRecord {
  id: string;
  userId: string;
  departmentId: string | null;
  departmentName: string | null;
  role: StaffRole;
  createdAt: string;
}

export type ModerationReasonCategory =
  | 'SPAM'
  | 'THREAT'
  | 'HARASSMENT'
  | 'PII_EXPOSURE'
  | 'UNSAFE_EVIDENCE'
  | 'MALICIOUS_UPLOAD'
  | 'UNSUPPORTED_ACCUSATION'
  | 'OTHER';

export interface ModerationQueueReport {
  id: string;
  publicReference: string;
  title: string;
  description: string;
  categoryName: string;
  status: ReportStatus;
  isFlagged: boolean;
  moderationStatus: ModerationStatus;
  moderationReason: string | null;
  createdAt: string;
}

export interface ModerationQueueEvidence {
  id: string;
  reportId: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  moderationStatus: ModerationStatus;
  moderationReason: string | null;
  uploadedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorUserId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  reason: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AuditLogListParams {
  page?: number;
  limit?: number;
  action?: string;
  resourceType?: string;
  actorUserId?: string;
  from?: string;
  to?: string;
}

export interface AnalyticsBucketItem {
  key: string;
  label: string;
  count: number | null;
  suppressed: boolean;
}

export interface AdminAnalyticsSummary {
  totalReports: number;
  flaggedReports: number;
  privacyThreshold: number;
  kpis: {
    pendingCases: number;
    assignedCases: number;
    inProgressCases: number;
    resolvedCases: number;
    rejectedCases: number;
    reopenedCases: number;
  };
  byStatus: Partial<Record<ReportStatus, number>>;
  byPriority: Partial<Record<Priority, number>>;
  byDepartment: Array<{
    departmentId: string | null;
    departmentName: string;
    count: number | null;
    suppressed: boolean;
  }>;
  byCategory: Array<{
    categoryCode: string;
    categoryName: string;
    count: number | null;
    suppressed: boolean;
  }>;
  caseAgeing: AnalyticsBucketItem[];
  medianHoursToFirstReview: number | null;
  medianHoursToAssignment: number | null;
  resolutionTrend: Array<{
    date: string;
    resolvedCount: number;
  }>;
  generatedAt: string;
}

export interface StaffReportSummary {
  id: string;
  publicReference: string;
  categoryCode: string;
  categoryName: string;
  title: string;
  locationLabel: string;
  status: ReportStatus;
  priority: Priority;
  assignedDepartmentId: string | null;
  assignedDepartmentName: string | null;
  assignedReviewerId: string | null;
  assignedReviewerName: string | null;
  isFlagged: boolean;
  moderationStatus: ModerationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StaffCaseEvent {
  id: string;
  actorUserId: string | null;
  actorDisplayName: string | null;
  eventType: string;
  fromStatus: ReportStatus | null;
  toStatus: ReportStatus | null;
  isPublic: boolean;
  note: string | null;
  createdAt: string;
}

export interface StaffAllowedTransition {
  toStatus: ReportStatus;
  noteRequired: boolean;
  isSensitive: boolean;
  noteLabel: string;
}

export interface StaffEligibleReviewer {
  id: string;
  displayName: string;
  role: StaffRole;
}

export interface StaffEvidenceMetadata {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  moderationStatus: ModerationStatus;
  uploadedAt: string;
}

export interface StaffReportDetail extends StaffReportSummary {
  description: string;
  observedAt: string | null;
  location: {
    label: string;
    latitude: number | null;
    longitude: number | null;
    precision: 'APPROXIMATE';
  };
  resolutionSummary: string | null;
  reporter: {
    identityVisible: false;
  };
  allowedTransitions: StaffAllowedTransition[];
  evidence: StaffEvidenceMetadata[];
  events: StaffCaseEvent[];
}

export interface StaffDashboardSummary {
  scope: 'GLOBAL' | 'DEPARTMENT';
  scopedDepartmentIds: string[];
  counts: {
    totalCases: number;
    newlySubmitted: number;
    underReview: number;
    assigned: number;
    inProgress: number;
    needsInformation: number;
    resolved: number;
    awaitingAction: number;
  };
  recentCases: StaffReportSummary[];
  generatedAt: string;
}

export interface StaffPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface StaffReportListParams {
  page?: number;
  limit?: number;
  status?: ReportStatus | '';
  categoryCode?: string;
  departmentId?: string;
  priority?: Priority | '';
  search?: string;
  from?: string;
  to?: string;
}

export const STAFF_ROUTES = {
  login: '/staff/login',
  dashboard: '/staff/dashboard',
  cases: '/staff/cases',
  caseDetail: (id: string) => `/staff/cases/${id}`,
  moderation: '/staff/moderation',
  audit: '/staff/audit',
  departments: '/staff/departments',
  routingRules: '/staff/routing-rules',
  analytics: '/staff/analytics',
} as const;
