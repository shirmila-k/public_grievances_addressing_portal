import type {
  CaseEventType,
  ModerationStatus,
  Priority,
  ReportStatus,
  UserRole,
} from '../../contracts/enums.js';
import type { AllowedTransitionOption } from './case-workflow.js';

export interface CaseEventRecord {
  id: string;
  reportId: string;
  actorUserId: string | null;
  actorDisplayName?: string | null;
  eventType: CaseEventType;
  fromStatus: ReportStatus | null;
  toStatus: ReportStatus | null;
  isPublic: boolean;
  note: string | null;
  createdAt: Date;
}

export interface EligibleReviewerDTO {
  id: string;
  displayName: string;
  role: UserRole;
}

export interface CaseEvidenceSummaryRecord {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: bigint;
  moderationStatus: ModerationStatus;
  uploadedAt: Date;
}

export interface StaffReportRecord {
  id: string;
  publicReference: string;
  categoryId: string;
  categoryCode: string;
  categoryName: string;
  title: string;
  description: string;
  observedAt: Date | null;
  locationText: string;
  latitude: number | null;
  longitude: number | null;
  status: ReportStatus;
  priority: Priority;
  assignedDepartmentId: string | null;
  assignedDepartmentName: string | null;
  assignedReviewerId: string | null;
  assignedReviewerName: string | null;
  isFlagged: boolean;
  moderationStatus: ModerationStatus;
  resolutionSummary: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StaffReportSummaryDTO {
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

export interface StaffDashboardSummaryDTO {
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
  recentCases: StaffReportSummaryDTO[];
  generatedAt: string;
}

export interface CaseEventDTO {
  id: string;
  actorUserId: string | null;
  actorDisplayName: string | null;
  eventType: CaseEventType;
  fromStatus: ReportStatus | null;
  toStatus: ReportStatus | null;
  isPublic: boolean;
  note: string | null;
  createdAt: string;
}

/**
 * Staff-safe case detail DTO.
 * Explicitly omits `reporter_private`, `reporterUserId`, and contact details.
 */
export interface StaffReportDetailDTO extends StaffReportSummaryDTO {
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
  allowedTransitions: AllowedTransitionOption[];
  evidence: Array<{
    id: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    moderationStatus: ModerationStatus;
    uploadedAt: string;
  }>;
  events: CaseEventDTO[];
}

export function toStaffReportSummaryDTO(r: StaffReportRecord): StaffReportSummaryDTO {
  return {
    id: r.id,
    publicReference: r.publicReference,
    categoryCode: r.categoryCode,
    categoryName: r.categoryName,
    title: r.title,
    locationLabel: r.locationText,
    status: r.status,
    priority: r.priority,
    assignedDepartmentId: r.assignedDepartmentId,
    assignedDepartmentName: r.assignedDepartmentName,
    assignedReviewerId: r.assignedReviewerId,
    assignedReviewerName: r.assignedReviewerName,
    isFlagged: r.isFlagged,
    moderationStatus: r.moderationStatus,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export function toCaseEventDTO(e: CaseEventRecord): CaseEventDTO {
  return {
    id: e.id,
    actorUserId: e.actorUserId,
    actorDisplayName: e.actorDisplayName ?? null,
    eventType: e.eventType,
    fromStatus: e.fromStatus,
    toStatus: e.toStatus,
    isPublic: e.isPublic,
    note: e.note,
    createdAt: e.createdAt.toISOString(),
  };
}
