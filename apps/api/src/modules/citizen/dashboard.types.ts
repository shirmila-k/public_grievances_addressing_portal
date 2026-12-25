export type ReportCategory =
  | 'ROAD_INFRASTRUCTURE'
  | 'WASTE_SANITATION'
  | 'WATER_LEAKAGE'
  | 'DRAINAGE_PROBLEM'
  | 'DRAINAGE_WATER'
  | 'STREETLIGHT_PUBLIC_FACILITY'
  | 'PUBLIC_SANITATION'
  | 'ELECTRICITY_INFRASTRUCTURE'
  | 'PUBLIC_HEALTH_ENVIRONMENT'
  | 'PUBLIC_SPACE_SAFETY'
  | 'OTHER';

export type ReportStatus =
  | 'SUBMITTED'
  | 'TRIAGE'
  | 'UNDER_REVIEW'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'NEEDS_INFORMATION'
  | 'ESCALATED'
  | 'RESOLVED'
  | 'REJECTED'
  | 'REOPENED';

export interface DashboardComplaintSummary {
  publicReference: string;
  title: string;
  category: ReportCategory;
  status: ReportStatus;
  locationLabel: string;
  description: string;
  submittedAt: string;
  updatedAt: string;
  latestNote: string | null;
}

export interface DashboardNotificationPreview {
  id: string;
  complaintReference: string;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
}

export interface DashboardStats {
  total: number;
  underReview: number;
  inProgress: number;
  resolved: number;
}

export type DashboardDataSource =
  | 'DATABASE'
  | 'SYNTHETIC_DEMO'
  | 'AWAITING_COMPLAINTS_MODULE';

export interface CitizenDashboardDTO {
  stats: DashboardStats;
  recentComplaints: DashboardComplaintSummary[];
  notifications: DashboardNotificationPreview[];
  meta: {
    dataSource: DashboardDataSource;
    notice: string | null;
  };
}
