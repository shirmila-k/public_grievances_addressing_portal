import crypto from 'node:crypto';
import type { CaseEventType, ReportStatus } from '../../contracts/enums.js';
import type { InMemoryAuditRepository } from '../audit/in-memory-audit.repository.js';
import type { InMemoryAuthRepository } from '../auth/in-memory-auth.repository.js';
import type { InMemoryDepartmentsRepository } from '../departments/in-memory-departments.repository.js';
import type {
  CasesRepository,
  StaffDashboardCounts,
  StaffReportListFilters,
} from './cases.repository.js';
import type {
  CaseEventRecord,
  CaseEvidenceSummaryRecord,
  EligibleReviewerDTO,
  StaffReportRecord,
} from './cases.types.js';

export class InMemoryCasesRepository implements CasesRepository {
  public reports: StaffReportRecord[] = [];
  public events: CaseEventRecord[] = [];
  public evidence: Array<CaseEvidenceSummaryRecord & { reportId: string }> = [];

  /** Test hook: when set, simulates a mid-transaction DB failure to verify rollback. */
  public failNextAuditWrite = false;

  private readonly deptRepo: InMemoryDepartmentsRepository;
  private readonly auditRepo: InMemoryAuditRepository;
  private readonly authRepo?: InMemoryAuthRepository;

  constructor(
    deptRepo: InMemoryDepartmentsRepository,
    auditRepo: InMemoryAuditRepository,
    authRepo?: InMemoryAuthRepository,
  ) {
    this.deptRepo = deptRepo;
    this.auditRepo = auditRepo;
    this.authRepo = authRepo;
  }

  private getDisplayName(userId: string | null): string | null {
    if (!userId || !this.authRepo) return null;
    return this.authRepo.users.find((u) => u.id === userId)?.displayName ?? null;
  }

  async isDepartmentActive(departmentId: string): Promise<boolean> {
    const dept = this.deptRepo.departments.find((d) => d.id === departmentId);
    return Boolean(dept?.isActive);
  }

  async isReviewerEligibleForDepartment(
    reviewerId: string,
    departmentId: string,
  ): Promise<boolean> {
    const dept = this.deptRepo.departments.find((d) => d.id === departmentId);
    if (!dept?.isActive) return false;
    if (this.authRepo) {
      const user = this.authRepo.users.find((u) => u.id === reviewerId);
      if (!user?.isActive) return false;
    }
    return this.deptRepo.roleAssignments.some(
      (r) =>
        r.userId === reviewerId &&
        r.departmentId === departmentId &&
        (r.role === 'REVIEWER' || r.role === 'ADMIN'),
    );
  }

  async listEligibleReviewers(departmentId: string): Promise<EligibleReviewerDTO[]> {
    const dept = this.deptRepo.departments.find((d) => d.id === departmentId);
    if (!dept?.isActive) return [];

    return this.deptRepo.roleAssignments
      .filter(
        (r) =>
          r.departmentId === departmentId &&
          (r.role === 'REVIEWER' || r.role === 'ADMIN'),
      )
      .map((r) => {
        const user = this.authRepo?.users.find((u) => u.id === r.userId);
        if (this.authRepo && (!user || !user.isActive)) return null;
        return {
          id: r.userId,
          displayName: user?.displayName ?? 'Staff Member',
          role: r.role,
        };
      })
      .filter((item): item is EligibleReviewerDTO => item !== null);
  }

  async listReports(
    filters: StaffReportListFilters,
  ): Promise<{ items: StaffReportRecord[]; total: number }> {
    const filtered = this.reports
      .filter((r) => {
        if (filters.allowedDepartmentIds !== 'ALL') {
          if (
            !r.assignedDepartmentId ||
            !filters.allowedDepartmentIds.includes(r.assignedDepartmentId)
          ) {
            return false;
          }
        }
        if (filters.departmentId && r.assignedDepartmentId !== filters.departmentId) {
          return false;
        }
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
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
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
      return (
        r.assignedDepartmentId !== null &&
        allowedDepartmentIds.includes(r.assignedDepartmentId)
      );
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
    return this.events
      .filter((e) => e.reportId === reportId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((e) => ({
        ...e,
        actorDisplayName: e.actorDisplayName ?? this.getDisplayName(e.actorUserId),
      }));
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

    // Snapshot for atomic rollback simulation
    const snapshot = {
      status: report.status,
      updatedAt: report.updatedAt,
      resolutionSummary: report.resolutionSummary,
    };
    const prevEventsLen = this.events.length;

    try {
      report.status = params.toStatus;
      report.updatedAt = new Date();
      if (params.resolutionSummary !== undefined) {
        report.resolutionSummary = params.resolutionSummary;
      }

      const event: CaseEventRecord = {
        id: crypto.randomUUID(),
        reportId: params.reportId,
        actorUserId: params.actorUserId,
        actorDisplayName: this.getDisplayName(params.actorUserId),
        eventType: params.eventType,
        fromStatus: params.fromStatus,
        toStatus: params.toStatus,
        isPublic: params.isPublic,
        note: params.note,
        createdAt: new Date(),
      };
      this.events.push(event);

      if (this.failNextAuditWrite) {
        this.failNextAuditWrite = false;
        throw new Error('Simulated transaction failure during audit insert');
      }

      await this.auditRepo.insert({
        actorUserId: params.actorUserId,
        action: params.auditAction,
        resourceType: 'REPORT',
        resourceId: params.reportId,
        reason: params.note,
        metadata: params.auditMetadata,
      });

      return { report, event };
    } catch (error) {
      // Roll back report and events so partial state is never persisted
      report.status = snapshot.status;
      report.updatedAt = snapshot.updatedAt;
      report.resolutionSummary = snapshot.resolutionSummary;
      this.events.length = prevEventsLen;
      throw error;
    }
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

    const snapshot = {
      assignedDepartmentId: report.assignedDepartmentId,
      assignedDepartmentName: report.assignedDepartmentName,
      assignedReviewerId: report.assignedReviewerId,
      assignedReviewerName: report.assignedReviewerName,
      updatedAt: report.updatedAt,
    };
    const prevEventsLen = this.events.length;

    try {
      const dept = this.deptRepo.departments.find((d) => d.id === params.departmentId);
      report.assignedDepartmentId = params.departmentId;
      report.assignedDepartmentName = dept?.name ?? null;
      report.assignedReviewerId = params.reviewerId;
      report.assignedReviewerName = this.getDisplayName(params.reviewerId);
      report.updatedAt = new Date();

      const event: CaseEventRecord = {
        id: crypto.randomUUID(),
        reportId: params.reportId,
        actorUserId: params.actorUserId,
        actorDisplayName: this.getDisplayName(params.actorUserId),
        eventType: params.isReassignment ? 'REASSIGNED' : 'ASSIGNED',
        fromStatus: null,
        toStatus: null,
        isPublic: false,
        note: params.reason,
        createdAt: new Date(),
      };
      this.events.push(event);

      if (this.failNextAuditWrite) {
        this.failNextAuditWrite = false;
        throw new Error('Simulated transaction failure during audit insert');
      }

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
    } catch (error) {
      Object.assign(report, snapshot);
      this.events.length = prevEventsLen;
      throw error;
    }
  }

  async addNoteWithEvent(params: {
    reportId: string;
    actorUserId: string;
    note: string;
    isPublic: boolean;
    eventType: CaseEventType;
  }): Promise<CaseEventRecord> {
    const prevEventsLen = this.events.length;
    try {
      const event: CaseEventRecord = {
        id: crypto.randomUUID(),
        reportId: params.reportId,
        actorUserId: params.actorUserId,
        actorDisplayName: this.getDisplayName(params.actorUserId),
        eventType: params.eventType,
        fromStatus: null,
        toStatus: null,
        isPublic: params.isPublic,
        note: params.note,
        createdAt: new Date(),
      };
      this.events.push(event);

      if (this.failNextAuditWrite) {
        this.failNextAuditWrite = false;
        throw new Error('Simulated transaction failure during audit insert');
      }

      await this.auditRepo.insert({
        actorUserId: params.actorUserId,
        action: 'CASE_NOTE_ADDED',
        resourceType: 'REPORT',
        resourceId: params.reportId,
        metadata: { isPublic: params.isPublic },
      });

      return event;
    } catch (error) {
      this.events.length = prevEventsLen;
      throw error;
    }
  }
}
