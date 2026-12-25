import type { Priority, ReportStatus } from '../../contracts/enums.js';
import type { InMemoryCasesRepository } from '../cases/in-memory-cases.repository.js';
import {
  type AnalyticsDateRange,
  type AnalyticsRepository,
  applyPrivacyThreshold,
  buildAgeingBuckets,
  computeMedian,
} from './analytics.repository.js';
import {
  ANALYTICS_PRIVACY_THRESHOLD,
  type AnalyticsSummaryDTO,
} from './analytics.types.js';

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

    const filteredIds = new Set(filtered.map((r) => r.id));
    const createdById = new Map(filtered.map((r) => [r.id, r.createdAt]));

    const byStatus: Partial<Record<ReportStatus, number>> = {};
    const byPriority: Partial<Record<Priority, number>> = {};
    const deptCounts = new Map<
      string,
      { departmentId: string | null; departmentName: string; rawCount: number }
    >();
    const catCounts = new Map<
      string,
      { categoryCode: string; categoryName: string; rawCount: number }
    >();
    const openCreatedDates: Date[] = [];

    for (const r of filtered) {
      byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
      byPriority[r.priority] = (byPriority[r.priority] ?? 0) + 1;

      const dKey = r.assignedDepartmentId ?? '__UNASSIGNED__';
      const existingDept = deptCounts.get(dKey) ?? {
        departmentId: r.assignedDepartmentId,
        departmentName: r.assignedDepartmentName ?? 'Unassigned',
        rawCount: 0,
      };
      existingDept.rawCount += 1;
      deptCounts.set(dKey, existingDept);

      const existingCat = catCounts.get(r.categoryCode) ?? {
        categoryCode: r.categoryCode,
        categoryName: r.categoryName,
        rawCount: 0,
      };
      existingCat.rawCount += 1;
      catCounts.set(r.categoryCode, existingCat);

      if (OPEN_STATUSES.has(r.status)) {
        openCreatedDates.push(r.createdAt);
      }
    }

    const firstReviewHours: number[] = [];
    const firstAssignHours: number[] = [];
    const seenReview = new Set<string>();
    const seenAssign = new Set<string>();
    const resolvedByDay = new Map<string, number>();

    const events = [...this.casesRepo.events]
      .filter((e) => filteredIds.has(e.reportId))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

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
      totalReports: filtered.length,
      flaggedReports: filtered.filter((r) => r.isFlagged).length,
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
      byDepartment: Array.from(deptCounts.values()).map((d) => ({
        departmentId: d.departmentId,
        departmentName: d.departmentName,
        ...applyPrivacyThreshold(d.rawCount),
      })),
      byCategory: Array.from(catCounts.values()).map((c) => ({
        categoryCode: c.categoryCode,
        categoryName: c.categoryName,
        ...applyPrivacyThreshold(c.rawCount),
      })),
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
