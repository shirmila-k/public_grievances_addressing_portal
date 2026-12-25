import type { Priority, ReportStatus } from '../../contracts/enums.js';
import type { InMemoryCasesRepository } from '../cases/in-memory-cases.repository.js';
import type { AnalyticsDateRange, AnalyticsRepository } from './analytics.repository.js';
import type { AnalyticsSummaryDTO } from './analytics.types.js';

export class InMemoryAnalyticsRepository implements AnalyticsRepository {
  private readonly casesRepo: InMemoryCasesRepository;

  constructor(casesRepo: InMemoryCasesRepository) {
    this.casesRepo = casesRepo;
  }

  async getSummary(range: AnalyticsDateRange): Promise<AnalyticsSummaryDTO> {
    const filtered = this.casesRepo.reports.filter((r) => {
      if (range.from && r.createdAt < range.from) return false;
      if (range.to && r.createdAt > range.to) return false;
      return true;
    });

    const byStatus: Partial<Record<ReportStatus, number>> = {};
    const byPriority: Partial<Record<Priority, number>> = {};
    const deptCounts = new Map<string, { departmentId: string | null; departmentName: string; count: number }>();
    const catCounts = new Map<string, { categoryCode: string; categoryName: string; count: number }>();

    for (const r of filtered) {
      byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
      byPriority[r.priority] = (byPriority[r.priority] ?? 0) + 1;

      const dKey = r.assignedDepartmentId ?? '__UNASSIGNED__';
      const existingDept = deptCounts.get(dKey) ?? {
        departmentId: r.assignedDepartmentId,
        departmentName: r.assignedDepartmentName ?? 'Unassigned',
        count: 0,
      };
      existingDept.count += 1;
      deptCounts.set(dKey, existingDept);

      const existingCat = catCounts.get(r.categoryCode) ?? {
        categoryCode: r.categoryCode,
        categoryName: r.categoryName,
        count: 0,
      };
      existingCat.count += 1;
      catCounts.set(r.categoryCode, existingCat);
    }

    return {
      totalReports: filtered.length,
      flaggedReports: filtered.filter((r) => r.isFlagged).length,
      byStatus,
      byPriority,
      byDepartment: Array.from(deptCounts.values()),
      byCategory: Array.from(catCounts.values()),
      generatedAt: new Date().toISOString(),
    };
  }
}
