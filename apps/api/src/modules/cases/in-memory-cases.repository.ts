import crypto from 'node:crypto';
import type { CaseEventType, ReportStatus } from '../../contracts/enums.js';
import type { InMemoryAuditRepository } from '../audit/in-memory-audit.repository.js';
import type { InMemoryDepartmentsRepository } from '../departments/in-memory-departments.repository.js';
import type {
  CasesRepository,
  StaffDashboardCounts,
  StaffReportListFilters,
} from './cases.repository.js';
import type {
  CaseEventRecord,
  CaseEvidenceSummaryRecord,
  StaffReportRecord,
} from './cases.types.js';

export class InMemoryCasesRepository implements CasesRepository {
  public reports: StaffReportRecord[] = [];
  public events: CaseEventRecord[] = [];
  public evidence: Array<CaseEvidenceSummaryRecord & { reportId: string }> = [];

  private readonly deptRepo: InMemoryDepartmentsRepository;
  private readonly auditRepo: InMemoryAuditRepository;

  constructor(
    deptRepo: InMemoryDepartmentsRepository,
    auditRepo: InMemoryAuditRepository,
  ) {
    this.deptRepo = deptRepo;
    this.auditRepo = auditRepo;
  }

  async isDepartmentActive(departmentId: string): Promise<boolean> {
    const dept = this.deptRepo.departments.find((d) => d.id === departmentId);
    return Boolean(dept?.isActive);
  }

  async listReports(
    filters: StaffReportListFilters,
  ): Promise<{ items: StaffReportRecord[]; total: number }> {
    const filtered = this.reports.filter((r) => {
      if (filters.allowedDepartmentIds !== 'ALL') {
        if (!r.assignedDepartmentId || !filters.allowedDepartmentIds.includes(r.assignedDepartmentId)) {
          return false;
        }
      }
      if (filters.departmentId && r.assignedDepartmentId !== filters.departmentId) return false;
      if (filters.status && r.status !== filters.status) return false;
      if (filters.priority && r.priority !== filters.priority) return false;
      if (filters.categoryCode && r.categoryCode !== filters.categoryCode) return false;
      if (filters.assignedReviewerId && r.assignedReviewerId !== filters.assignedReviewerId) {
        return false;
      }
      if (filters.search) {
        const needle = filters.search.toLowerCase();
        const hay = `${r.publicReference} ${r.title} ${r.locationText}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      if (filters.from && r.createdAt < filters.from) return false;
      if (filters.to && r.createdAt > filters.to) return false;
      return true;
    }).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const start = (filters.page - 1) * filters.limit;
    return {
      items: filtered.slice(start, start + filters.limit),
      total: filtered.length,
    };
  }

  async getDashboardSummaryData(
    allowedDepartmentIds: string[] | 'ALL',
  ): Promise<{ counts: StaffDashboardCounts; recentCases: StaffReportRecord[] }> {
    const scoped = this.reports.filter((r) => {
      if (allowedDepartmentIds === 'ALL') return true;
      return r.assignedDepartmentId !== null && allowedDepartmentIds.includes(r.assignedDepartmentId);
    });

    const countOf = (...statuses: ReportStatus[]) =>
      scoped.filter((r) => statuses.includes(r.status)).length;

    const recentCases = [...scoped]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 5);

    return {
      counts: {
        totalCases: scoped.length,
        newlySubmitted: countOf('SUBMITTED'),
        underReview: countOf('TRIAGE', 'UNDER_REVIEW'),
        assigned: countOf('ASSIGNED'),
        inProgress: countOf('IN_PROGRESS'),
        needsInformation: countOf('NEEDS_INFORMATION'),
        resolved: countOf('RESOLVED'),
        awaitingAction: countOf(
          'SUBMITTED',
          'TRIAGE',
          'UNDER_REVIEW',
          'ASSIGNED',
          'ESCALATED',
          'REOPENED',
        ),
      },
      recentCases,
    };
  }

  async findReportById(id: string): Promise<StaffReportRecord | null> {
    return this.reports.find((r) => r.id === id) ?? null;
  }

  async findEventsForReport(reportId: string): Promise<CaseEventRecord[]> {
    return this.events.filter((e) => e.reportId === reportId);
  }

  async findEvidenceForReport(reportId: string): Promise<CaseEvidenceSummaryRecord[]> {
    return this.evidence.filter((e) => e.reportId === reportId);
  }

  async transitionStatusWithEvent(params: {
    reportId: string;
    actorUserId: string;
    fromStatus: ReportStatus;
    toStatus: ReportStatus;
    eventType: CaseEventType;
    note: string | null;
    isPublic: boolean;
    resolutionSummary?: string | null;
    auditAction: string;
    auditMetadata: Record<string, unknown>;
  }): Promise<{ report: StaffReportRecord; event: CaseEventRecord }> {
    const report = this.reports.find((r) => r.id === params.reportId);
    if (!report) throw new Error('Report not found');
    report.status = params.toStatus;
    report.updatedAt = new Date();
    if (params.resolutionSummary !== undefined) {
      report.resolutionSummary = params.resolutionSummary;
    }

    const event: CaseEventRecord = {
      id: crypto.randomUUID(),
      reportId: params.reportId,
      actorUserId: params.actorUserId,
      eventType: params.eventType,
      fromStatus: params.fromStatus,
      toStatus: params.toStatus,
      isPublic: params.isPublic,
      note: params.note,
      createdAt: new Date(),
    };
    this.events.push(event);

    await this.auditRepo.insert({
      actorUserId: params.actorUserId,
      action: params.auditAction,
      resourceType: 'REPORT',
      resourceId: params.reportId,
      reason: params.note,
      metadata: params.auditMetadata,
    });

    return { report, event };
  }

  async assignReportWithEvent(params: {
    reportId: string;
    actorUserId: string;
    departmentId: string;
    reviewerId: string | null;
    previousDepartmentId: string | null;
    reason: string | null;
    isReassignment: boolean;
  }): Promise<{ report: StaffReportRecord; event: CaseEventRecord }> {
    const report = this.reports.find((r) => r.id === params.reportId);
    if (!report) throw new Error('Report not found');
    const dept = this.deptRepo.departments.find((d) => d.id === params.departmentId);
    report.assignedDepartmentId = params.departmentId;
    report.assignedDepartmentName = dept?.name ?? null;
    report.assignedReviewerId = params.reviewerId;
    report.updatedAt = new Date();

    const event: CaseEventRecord = {
      id: crypto.randomUUID(),
      reportId: params.reportId,
      actorUserId: params.actorUserId,
      eventType: params.isReassignment ? 'REASSIGNED' : 'ASSIGNED',
      fromStatus: null,
      toStatus: null,
      isPublic: false,
      note: params.reason,
      createdAt: new Date(),
    };
    this.events.push(event);

    await this.auditRepo.insert({
      actorUserId: params.actorUserId,
      action: params.isReassignment ? 'CASE_REASSIGNED' : 'CASE_ASSIGNED',
      resourceType: 'REPORT',
      resourceId: params.reportId,
      reason: params.reason,
      metadata: {
        previousDepartmentId: params.previousDepartmentId,
        newDepartmentId: params.departmentId,
        assignedReviewerId: params.reviewerId,
      },
    });

    return { report, event };
  }

  async addNoteWithEvent(params: {
    reportId: string;
    actorUserId: string;
    note: string;
    isPublic: boolean;
    eventType: CaseEventType;
  }): Promise<CaseEventRecord> {
    const event: CaseEventRecord = {
      id: crypto.randomUUID(),
      reportId: params.reportId,
      actorUserId: params.actorUserId,
      eventType: params.eventType,
      fromStatus: null,
      toStatus: null,
      isPublic: params.isPublic,
      note: params.note,
      createdAt: new Date(),
    };
    this.events.push(event);
    await this.auditRepo.insert({
      actorUserId: params.actorUserId,
      action: 'CASE_NOTE_ADDED',
      resourceType: 'REPORT',
      resourceId: params.reportId,
      metadata: { isPublic: params.isPublic },
    });
    return event;
  }
}
