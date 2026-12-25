import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  CaseEventType,
  Priority,
  ReportStatus,
} from '../../contracts/enums.js';
import type {
  CaseEventRecord,
  CaseEvidenceSummaryRecord,
  EligibleReviewerDTO,
  StaffReportRecord,
} from './cases.types.js';

export interface StaffReportListFilters {
  allowedDepartmentIds: string[] | 'ALL';
  status?: ReportStatus;
  categoryCode?: string;
  departmentId?: string;
  priority?: Priority;
  search?: string;
  assignedReviewerId?: string;
  from?: Date;
  to?: Date;
  page: number;
  limit: number;
}

export interface StaffDashboardCounts {
  totalCases: number;
  newlySubmitted: number;
  underReview: number;
  assigned: number;
  inProgress: number;
  needsInformation: number;
  resolved: number;
  awaitingAction: number;
}

export interface CasesRepository {
  listReports(
    filters: StaffReportListFilters,
  ): Promise<{ items: StaffReportRecord[]; total: number }>;
  getDashboardSummaryData(
    allowedDepartmentIds: string[] | 'ALL',
  ): Promise<{ counts: StaffDashboardCounts; recentCases: StaffReportRecord[] }>;
  findReportById(id: string): Promise<StaffReportRecord | null>;
  findEventsForReport(reportId: string): Promise<CaseEventRecord[]>;
  findEvidenceForReport(reportId: string): Promise<CaseEvidenceSummaryRecord[]>;
  isDepartmentActive(departmentId: string): Promise<boolean>;
  isReviewerEligibleForDepartment(
    reviewerId: string,
    departmentId: string,
  ): Promise<boolean>;
  listEligibleReviewers(departmentId: string): Promise<EligibleReviewerDTO[]>;
  transitionStatusWithEvent(params: {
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
  }): Promise<{ report: StaffReportRecord; event: CaseEventRecord }>;
  assignReportWithEvent(params: {
    reportId: string;
    actorUserId: string;
    departmentId: string;
    reviewerId: string | null;
    previousDepartmentId: string | null;
    reason: string | null;
    isReassignment: boolean;
  }): Promise<{ report: StaffReportRecord; event: CaseEventRecord }>;
  addNoteWithEvent(params: {
    reportId: string;
    actorUserId: string;
    note: string;
    isPublic: boolean;
    eventType: CaseEventType;
  }): Promise<CaseEventRecord>;
}

const reportSelect = {
  id: true,
  publicReference: true,
  categoryId: true,
  category: { select: { code: true, name: true } },
  title: true,
  description: true,
  observedAt: true,
  locationText: true,
  latitude: true,
  longitude: true,
  status: true,
  priority: true,
  assignedDepartmentId: true,
  assignedDepartment: { select: { name: true } },
  assignedReviewerId: true,
  assignedReviewer: { select: { displayName: true } },
  isFlagged: true,
  moderationStatus: true,
  resolutionSummary: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ReportSelect;

type SelectedReport = Prisma.ReportGetPayload<{ select: typeof reportSelect }>;

function mapReport(r: SelectedReport): StaffReportRecord {
  return {
    id: r.id,
    publicReference: r.publicReference,
    categoryId: r.categoryId,
    categoryCode: r.category.code,
    categoryName: r.category.name,
    title: r.title,
    description: r.description,
    observedAt: r.observedAt,
    locationText: r.locationText,
    latitude: r.latitude !== null ? Number(r.latitude) : null,
    longitude: r.longitude !== null ? Number(r.longitude) : null,
    status: r.status,
    priority: r.priority,
    assignedDepartmentId: r.assignedDepartmentId,
    assignedDepartmentName: r.assignedDepartment?.name ?? null,
    assignedReviewerId: r.assignedReviewerId,
    assignedReviewerName: r.assignedReviewer?.displayName ?? null,
    isFlagged: r.isFlagged,
    moderationStatus: r.moderationStatus,
    resolutionSummary: r.resolutionSummary,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

export class PrismaCasesRepository implements CasesRepository {
  private readonly db: PrismaClient;

  constructor(db: PrismaClient) {
    this.db = db;
  }

  async isDepartmentActive(departmentId: string): Promise<boolean> {
    const dept = await this.db.department.findUnique({
      where: { id: departmentId },
      select: { isActive: true },
    });
    return Boolean(dept?.isActive);
  }

  async isReviewerEligibleForDepartment(
    reviewerId: string,
    departmentId: string,
  ): Promise<boolean> {
    const assignment = await this.db.userDepartmentRole.findFirst({
      where: {
        userId: reviewerId,
        departmentId,
        role: { in: ['REVIEWER', 'ADMIN'] },
        user: { isActive: true },
        department: { isActive: true },
      },
      select: { id: true },
    });
    return Boolean(assignment);
  }

  async listEligibleReviewers(departmentId: string): Promise<EligibleReviewerDTO[]> {
    const rows = await this.db.userDepartmentRole.findMany({
      where: {
        departmentId,
        role: { in: ['REVIEWER', 'ADMIN'] },
        user: { isActive: true },
        department: { isActive: true },
      },
      select: {
        role: true,
        user: { select: { id: true, displayName: true } },
      },
      orderBy: { user: { displayName: 'asc' } },
    });
    return rows.map((row) => ({
      id: row.user.id,
      displayName: row.user.displayName,
      role: row.role,
    }));
  }

  async listReports(
    filters: StaffReportListFilters,
  ): Promise<{ items: StaffReportRecord[]; total: number }> {
    const where: Prisma.ReportWhereInput = {};

    if (filters.allowedDepartmentIds !== 'ALL') {
      where.assignedDepartmentId = { in: filters.allowedDepartmentIds };
    }
    if (filters.departmentId) {
      where.assignedDepartmentId = filters.departmentId;
    }
    if (filters.status) where.status = filters.status;
    if (filters.priority) where.priority = filters.priority;
    if (filters.categoryCode) where.category = { code: filters.categoryCode };
    if (filters.assignedReviewerId) where.assignedReviewerId = filters.assignedReviewerId;
    if (filters.search) {
      where.OR = [
        { publicReference: { contains: filters.search, mode: 'insensitive' } },
        { title: { contains: filters.search, mode: 'insensitive' } },
        { locationText: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    if (filters.from || filters.to) {
      where.createdAt = {
        ...(filters.from ? { gte: filters.from } : {}),
        ...(filters.to ? { lte: filters.to } : {}),
      };
    }

    const skip = (filters.page - 1) * filters.limit;
    const [rows, total] = await this.db.$transaction([
      this.db.report.findMany({
        where,
        select: reportSelect,
        orderBy: { createdAt: 'desc' },
        skip,
        take: filters.limit,
      }),
      this.db.report.count({ where }),
    ]);

    return { items: rows.map(mapReport), total };
  }

  async getDashboardSummaryData(
    allowedDepartmentIds: string[] | 'ALL',
  ): Promise<{ counts: StaffDashboardCounts; recentCases: StaffReportRecord[] }> {
    const scopeWhere: Prisma.ReportWhereInput =
      allowedDepartmentIds === 'ALL'
        ? {}
        : { assignedDepartmentId: { in: allowedDepartmentIds } };

    const [grouped, recentRows] = await Promise.all([
      this.db.report.groupBy({
        by: ['status'],
        where: scopeWhere,
        _count: { _all: true },
      }),
      this.db.report.findMany({
        where: scopeWhere,
        select: reportSelect,
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);

    const byStatus = new Map<ReportStatus, number>();
    let totalCases = 0;
    for (const row of grouped) {
      byStatus.set(row.status, row._count._all);
      totalCases += row._count._all;
    }

    const countOf = (...statuses: ReportStatus[]) =>
      statuses.reduce((sum, s) => sum + (byStatus.get(s) ?? 0), 0);

    return {
      counts: {
        totalCases,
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
      recentCases: recentRows.map(mapReport),
    };
  }

  async findReportById(id: string): Promise<StaffReportRecord | null> {
    const row = await this.db.report.findUnique({
      where: { id },
      select: reportSelect,
    });
    return row ? mapReport(row) : null;
  }

  async findEventsForReport(reportId: string): Promise<CaseEventRecord[]> {
    const rows = await this.db.caseEvent.findMany({
      where: { reportId },
      include: { actor: { select: { displayName: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => ({
      id: row.id,
      reportId: row.reportId,
      actorUserId: row.actorUserId,
      actorDisplayName: row.actor?.displayName ?? null,
      eventType: row.eventType,
      fromStatus: row.fromStatus,
      toStatus: row.toStatus,
      isPublic: row.isPublic,
      note: row.note,
      createdAt: row.createdAt,
    }));
  }

  async findEvidenceForReport(reportId: string): Promise<CaseEvidenceSummaryRecord[]> {
    return this.db.evidence.findMany({
      where: { reportId },
      select: {
        id: true,
        originalFilename: true,
        mimeType: true,
        sizeBytes: true,
        moderationStatus: true,
        uploadedAt: true,
      },
      orderBy: { uploadedAt: 'asc' },
    });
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
    const [report, event] = await this.db.$transaction([
      this.db.report.update({
        where: { id: params.reportId },
        data: {
          status: params.toStatus,
          ...(params.resolutionSummary !== undefined
            ? { resolutionSummary: params.resolutionSummary }
            : {}),
        },
        select: reportSelect,
      }),
      this.db.caseEvent.create({
        data: {
          reportId: params.reportId,
          actorUserId: params.actorUserId,
          eventType: params.eventType,
          fromStatus: params.fromStatus,
          toStatus: params.toStatus,
          isPublic: params.isPublic,
          note: params.note,
        },
        include: { actor: { select: { displayName: true } } },
      }),
      this.db.auditLog.create({
        data: {
          actorUserId: params.actorUserId,
          action: params.auditAction,
          resourceType: 'REPORT',
          resourceId: params.reportId,
          reason: params.note,
          metadata: params.auditMetadata as Prisma.InputJsonValue,
        },
      }),
    ]);

    return {
      report: mapReport(report),
      event: {
        id: event.id,
        reportId: event.reportId,
        actorUserId: event.actorUserId,
        actorDisplayName: event.actor?.displayName ?? null,
        eventType: event.eventType,
        fromStatus: event.fromStatus,
        toStatus: event.toStatus,
        isPublic: event.isPublic,
        note: event.note,
        createdAt: event.createdAt,
      },
    };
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
    const eventType: CaseEventType = params.isReassignment ? 'REASSIGNED' : 'ASSIGNED';
    const [report, event] = await this.db.$transaction([
      this.db.report.update({
        where: { id: params.reportId },
        data: {
          assignedDepartmentId: params.departmentId,
          assignedReviewerId: params.reviewerId,
        },
        select: reportSelect,
      }),
      this.db.caseEvent.create({
        data: {
          reportId: params.reportId,
          actorUserId: params.actorUserId,
          eventType,
          isPublic: false,
          note: params.reason,
        },
        include: { actor: { select: { displayName: true } } },
      }),
      this.db.auditLog.create({
        data: {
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
        },
      }),
    ]);

    return {
      report: mapReport(report),
      event: {
        id: event.id,
        reportId: event.reportId,
        actorUserId: event.actorUserId,
        actorDisplayName: event.actor?.displayName ?? null,
        eventType: event.eventType,
        fromStatus: event.fromStatus,
        toStatus: event.toStatus,
        isPublic: event.isPublic,
        note: event.note,
        createdAt: event.createdAt,
      },
    };
  }

  async addNoteWithEvent(params: {
    reportId: string;
    actorUserId: string;
    note: string;
    isPublic: boolean;
    eventType: CaseEventType;
  }): Promise<CaseEventRecord> {
    const [event] = await this.db.$transaction([
      this.db.caseEvent.create({
        data: {
          reportId: params.reportId,
          actorUserId: params.actorUserId,
          eventType: params.eventType,
          isPublic: params.isPublic,
          note: params.note,
        },
        include: { actor: { select: { displayName: true } } },
      }),
      this.db.auditLog.create({
        data: {
          actorUserId: params.actorUserId,
          action: 'CASE_NOTE_ADDED',
          resourceType: 'REPORT',
          resourceId: params.reportId,
          metadata: { isPublic: params.isPublic },
        },
      }),
    ]);
    return {
      id: event.id,
      reportId: event.reportId,
      actorUserId: event.actorUserId,
      actorDisplayName: event.actor?.displayName ?? null,
      eventType: event.eventType,
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      isPublic: event.isPublic,
      note: event.note,
      createdAt: event.createdAt,
    };
  }
}
