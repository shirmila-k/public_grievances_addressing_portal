import type { Priority, ReportStatus } from '../../contracts/enums.js';

export const ANALYTICS_PRIVACY_THRESHOLD = 3;

export interface AnalyticsBucketItem {
  label: string;
  key: string;
  count: number | null;
  suppressed: boolean;
}

export interface AnalyticsSummaryDTO {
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
