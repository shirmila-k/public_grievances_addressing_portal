import type { Priority, ReportStatus } from '../../contracts/enums.js';

export interface AnalyticsSummaryDTO {
  totalReports: number;
  flaggedReports: number;
  byStatus: Partial<Record<ReportStatus, number>>;
  byPriority: Partial<Record<Priority, number>>;
  byDepartment: Array<{
    departmentId: string | null;
    departmentName: string;
    count: number;
  }>;
  byCategory: Array<{
    categoryCode: string;
    categoryName: string;
    count: number;
  }>;
  generatedAt: string;
}
