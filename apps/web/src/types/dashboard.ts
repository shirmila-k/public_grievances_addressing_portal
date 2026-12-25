import type { ReportCategory, ReportStatus } from './common';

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

export interface CitizenDashboardData {
  stats: DashboardStats;
  recentComplaints: DashboardComplaintSummary[];
  notifications: DashboardNotificationPreview[];
  meta: {
    dataSource: DashboardDataSource;
    notice: string | null;
  };
}

export interface CitizenDashboardResponse {
  data: CitizenDashboardData;
}
