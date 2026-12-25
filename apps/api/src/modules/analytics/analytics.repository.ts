import type { Prisma, PrismaClient } from '@prisma/client';
import type { Priority, ReportStatus } from '../../contracts/enums.js';
import type { AnalyticsSummaryDTO } from './analytics.types.js';

export interface AnalyticsDateRange {
  from?: Date;
  to?: Date;
}

export interface AnalyticsRepository {
  getSummary(range: AnalyticsDateRange): Promise<AnalyticsSummaryDTO>;
}

/**
 * Strictly aggregate operational metrics — never exposes reporter identities or case text.
 */
export class PrismaAnalyticsRepository implements AnalyticsRepository {
  private readonly db: PrismaClient;

  constructor(db: PrismaClient) {
    this.db = db;
  }

  async getSummary(range: AnalyticsDateRange): Promise<AnalyticsSummaryDTO> {
    const where: Prisma.ReportWhereInput =
      range.from || range.to
        ? {
            createdAt: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {}),
            },
          }
        : {};

    const [
      totalReports,
      flaggedReports,
      statusGroups,
      priorityGroups,
      deptGroups,
      categoryGroups,
      departments,
      categories,
    ] = await Promise.all([
      this.db.report.count({ where }),
      this.db.report.count({ where: { ...where, isFlagged: true } }),
      this.db.report.groupBy({ by: ['status'], where, _count: { _all: true } }),
      this.db.report.groupBy({ by: ['priority'], where, _count: { _all: true } }),
      this.db.report.groupBy({ by: ['assignedDepartmentId'], where, _count: { _all: true } }),
      this.db.report.groupBy({ by: ['categoryId'], where, _count: { _all: true } }),
      this.db.department.findMany({ select: { id: true, name: true } }),
      this.db.category.findMany({ select: { id: true, code: true, name: true } }),
    ]);

    const deptNameMap = new Map(departments.map((d) => [d.id, d.name]));
    const catMap = new Map(categories.map((c) => [c.id, c]));

    const byStatus: Partial<Record<ReportStatus, number>> = {};
    for (const g of statusGroups) {
      byStatus[g.status] = g._count._all;
    }

    const byPriority: Partial<Record<Priority, number>> = {};
    for (const g of priorityGroups) {
      byPriority[g.priority] = g._count._all;
    }

    return {
      totalReports,
      flaggedReports,
      byStatus,
      byPriority,
      byDepartment: deptGroups.map((g) => ({
        departmentId: g.assignedDepartmentId,
        departmentName: g.assignedDepartmentId
          ? deptNameMap.get(g.assignedDepartmentId) ?? 'Unknown'
          : 'Unassigned',
        count: g._count._all,
      })),
      byCategory: categoryGroups.map((g) => {
        const cat = catMap.get(g.categoryId);
        return {
          categoryCode: cat?.code ?? 'UNKNOWN',
          categoryName: cat?.name ?? 'Unknown',
          count: g._count._all,
        };
      }),
      generatedAt: new Date().toISOString(),
    };
  }
}
