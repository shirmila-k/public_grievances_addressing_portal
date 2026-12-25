import type { Prisma, PrismaClient } from '@prisma/client';
import type { Priority, ReportStatus } from '../../contracts/enums.js';
import {
  ANALYTICS_PRIVACY_THRESHOLD,
  type AnalyticsBucketItem,
  type AnalyticsSummaryDTO,
} from './analytics.types.js';

export interface AnalyticsDateRange {
  from?: Date;
  to?: Date;
}

export interface AnalyticsRepository {
  getSummary(range: AnalyticsDateRange): Promise<AnalyticsSummaryDTO>;
}

const OPEN_STATUSES = new Set<ReportStatus>([
  'SUBMITTED',
  'TRIAGE',
  'UNDER_REVIEW',
  'ASSIGNED',
  'IN_PROGRESS',
  'NEEDS_INFORMATION',
  'ESCALATED',
  'REOPENED',
]);

export function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const raw = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  return Math.round(raw * 10) / 10;
}

export function applyPrivacyThreshold(rawCount: number): {
  count: number | null;
  suppressed: boolean;
} {
  if (rawCount > 0 && rawCount < ANALYTICS_PRIVACY_THRESHOLD) {
    return { count: null, suppressed: true };
  }
  return { count: rawCount, suppressed: false };
}

export function buildAgeingBuckets(
  createdDates: Date[],
  nowMs: number,
): AnalyticsBucketItem[] {
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;

  for (const createdAt of createdDates) {
    const ageDays = (nowMs - createdAt.getTime()) / (1000 * 60 * 60 * 24);
    if (ageDays < 3) b0 += 1;
    else if (ageDays < 8) b1 += 1;
    else if (ageDays < 31) b2 += 1;
    else b3 += 1;
  }

  return [
    { key: '0-2d', label: '0–2 days', count: b0, suppressed: false },
    { key: '3-7d', label: '3–7 days', count: b1, suppressed: false },
    { key: '8-30d', label: '8–30 days', count: b2, suppressed: false },
    { key: '30+d', label: 'Over 30 days', count: b3, suppressed: false },
  ];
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

    const [reports, events, departments, categories] = await Promise.all([
      this.db.report.findMany({
        where,
        select: {
          id: true,
          status: true,
          priority: true,
          assignedDepartmentId: true,
          categoryId: true,
          isFlagged: true,
          createdAt: true,
        },
      }),
      this.db.caseEvent.findMany({
        where: {
          report: where,
          eventType: { in: ['STATUS_CHANGED', 'ASSIGNED', 'REASSIGNED'] },
        },
        select: {
          reportId: true,
          eventType: true,
          toStatus: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.db.department.findMany({ select: { id: true, name: true } }),
      this.db.category.findMany({ select: { id: true, code: true, name: true } }),
    ]);

    const deptNameMap = new Map(departments.map((d) => [d.id, d.name]));
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const createdById = new Map(reports.map((r) => [r.id, r.createdAt]));

    const byStatus: Partial<Record<ReportStatus, number>> = {};
    const byPriority: Partial<Record<Priority, number>> = {};
    const deptCounts = new Map<string, number>();
    const catCounts = new Map<string, number>();
    const openCreatedDates: Date[] = [];

    for (const r of reports) {
      byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
      byPriority[r.priority] = (byPriority[r.priority] ?? 0) + 1;

      const dKey = r.assignedDepartmentId ?? '__UNASSIGNED__';
      deptCounts.set(dKey, (deptCounts.get(dKey) ?? 0) + 1);
      catCounts.set(r.categoryId, (catCounts.get(r.categoryId) ?? 0) + 1);

      if (OPEN_STATUSES.has(r.status)) {
        openCreatedDates.push(r.createdAt);
      }
    }

    const firstReviewHours: number[] = [];
    const firstAssignHours: number[] = [];
    const seenReview = new Set<string>();
    const seenAssign = new Set<string>();
    const resolvedByDay = new Map<string, number>();

    for (const ev of events) {
      const createdAt = createdById.get(ev.reportId);
      if (!createdAt) continue;
      const diffHours = Math.max(0, (ev.createdAt.getTime() - createdAt.getTime()) / 3_600_000);

      if (
        !seenReview.has(ev.reportId) &&
        ev.eventType === 'STATUS_CHANGED' &&
        (ev.toStatus === 'TRIAGE' || ev.toStatus === 'UNDER_REVIEW')
      ) {
        seenReview.add(ev.reportId);
        firstReviewHours.push(diffHours);
      }

      if (
        !seenAssign.has(ev.reportId) &&
        (ev.eventType === 'ASSIGNED' || ev.toStatus === 'ASSIGNED')
      ) {
        seenAssign.add(ev.reportId);
        firstAssignHours.push(diffHours);
      }

      if (ev.eventType === 'STATUS_CHANGED' && ev.toStatus === 'RESOLVED') {
        const day = ev.createdAt.toISOString().slice(0, 10);
        resolvedByDay.set(day, (resolvedByDay.get(day) ?? 0) + 1);
      }
    }

    const statusCount = (s: ReportStatus) => byStatus[s] ?? 0;

    return {
      totalReports: reports.length,
      flaggedReports: reports.filter((r) => r.isFlagged).length,
      privacyThreshold: ANALYTICS_PRIVACY_THRESHOLD,
      kpis: {
        pendingCases:
          statusCount('SUBMITTED') +
          statusCount('TRIAGE') +
          statusCount('UNDER_REVIEW') +
          statusCount('NEEDS_INFORMATION') +
          statusCount('ESCALATED'),
        assignedCases: statusCount('ASSIGNED'),
        inProgressCases: statusCount('IN_PROGRESS'),
        resolvedCases: statusCount('RESOLVED'),
        rejectedCases: statusCount('REJECTED'),
        reopenedCases: statusCount('REOPENED'),
      },
      byStatus,
      byPriority,
      byDepartment: Array.from(deptCounts.entries()).map(([key, raw]) => {
        const departmentId = key === '__UNASSIGNED__' ? null : key;
        return {
          departmentId,
          departmentName: departmentId ? deptNameMap.get(departmentId) ?? 'Unknown' : 'Unassigned',
          ...applyPrivacyThreshold(raw),
        };
      }),
      byCategory: Array.from(catCounts.entries()).map(([categoryId, raw]) => {
        const cat = catMap.get(categoryId);
        return {
          categoryCode: cat?.code ?? 'UNKNOWN',
          categoryName: cat?.name ?? 'Unknown',
          ...applyPrivacyThreshold(raw),
        };
      }),
      caseAgeing: buildAgeingBuckets(openCreatedDates, Date.now()),
      medianHoursToFirstReview: computeMedian(firstReviewHours),
      medianHoursToAssignment: computeMedian(firstAssignHours),
      resolutionTrend: Array.from(resolvedByDay.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, resolvedCount]) => ({ date, resolvedCount })),
      generatedAt: new Date().toISOString(),
    };
  }
}
