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
}

export interface StaffCategory {
  id: string;
  code: ReportCategory | string;
  name: string;
  description: string;
  isActive: boolean;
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
