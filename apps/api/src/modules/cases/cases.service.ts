import { AppError } from '../../lib/errors.js';
import {
  type StaffContext,
  staffCanAccessDepartment,
  staffHasPermission,
} from '../../middleware/authorize.js';
import type { AuditService } from '../audit/audit.service.js';
import {
  getAllowedTransitionOptions,
  isNoteRequiredForStatus,
  isRoleAllowedForTransition,
  isTransitionAllowed,
} from './case-workflow.js';
import type { CasesRepository } from './cases.repository.js';
import type {
  AddCaseNoteInput,
  AssignCaseInput,
  EvidenceAccessRequestInput,
  StaffReportsQuery,
  UpdateCaseStatusInput,
} from './cases.schema.js';
import {
  type CaseEventDTO,
  type EligibleReviewerDTO,
  type StaffDashboardSummaryDTO,
  type StaffReportDetailDTO,
  type StaffReportSummaryDTO,
  toCaseEventDTO,
  toStaffReportSummaryDTO,
} from './cases.types.js';

export interface EvidenceAccessAdapter {
  createSignedReadUrl(params: {
    evidenceId: string;
    reportId: string;
    ttlSeconds: number;
  }): Promise<{ url: string; expiresAt: string }>;
}

export class CasesService {
  private readonly repo: CasesRepository;
  private readonly auditService?: AuditService;
  private readonly evidenceStorage?: EvidenceAccessAdapter;

  constructor(
    repo: CasesRepository,
    options?: {
      auditService?: AuditService;
      evidenceStorage?: EvidenceAccessAdapter;
    },
  ) {
    this.repo = repo;
    this.auditService = options?.auditService;
    this.evidenceStorage = options?.evidenceStorage;
  }

  async getDashboardSummary(staff: StaffContext): Promise<StaffDashboardSummaryDTO> {
    if (!staffHasPermission(staff, 'cases:read_scoped')) {
      throw new AppError(
        403,
        'FORBIDDEN_PERMISSION',
        'You do not have permission to view the department dashboard.',
      );
    }

    const allowedDepartmentIds = staff.hasGlobalCaseAccess
      ? 'ALL'
      : staff.scopedDepartmentIds;
    const { counts, recentCases } =
      await this.repo.getDashboardSummaryData(allowedDepartmentIds);

    return {
      scope: staff.hasGlobalCaseAccess ? 'GLOBAL' : 'DEPARTMENT',
      scopedDepartmentIds: staff.scopedDepartmentIds,
      counts,
      recentCases: recentCases.map(toStaffReportSummaryDTO),
      generatedAt: new Date().toISOString(),
    };
  }

  async listReports(
    staff: StaffContext,
    query: StaffReportsQuery,
  ): Promise<{
    items: StaffReportSummaryDTO[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    if (!staffHasPermission(staff, 'cases:read_scoped')) {
      throw new AppError(
        403,
        'FORBIDDEN_PERMISSION',
        'You do not have permission to view the department case queue.',
      );
    }

    if (query.departmentId && !staffCanAccessDepartment(staff, query.departmentId)) {
      throw new AppError(
        403,
        'DEPARTMENT_SCOPE_FORBIDDEN',
        'You are not authorized to view cases in that department.',
      );
    }

    const { items, total } = await this.repo.listReports({
      allowedDepartmentIds: staff.hasGlobalCaseAccess ? 'ALL' : staff.scopedDepartmentIds,
      status: query.status,
      categoryCode: query.categoryCode,
      departmentId: query.departmentId,
      priority: query.priority,
      search: query.search,
      assignedReviewerId: query.assignedToMe ? staff.userId : undefined,
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
      page: query.page,
      limit: query.limit,
    });

    return {
      items: items.map(toStaffReportSummaryDTO),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async listEligibleReviewers(
    staff: StaffContext,
    departmentId: string,
  ): Promise<EligibleReviewerDTO[]> {
    if (!staffCanAccessDepartment(staff, departmentId)) {
      throw new AppError(
        403,
        'DEPARTMENT_SCOPE_FORBIDDEN',
        'You are not authorized to view reviewers for that department.',
      );
    }
    return this.repo.listEligibleReviewers(departmentId);
  }

  async getReportDetail(
    staff: StaffContext,
    reportId: string,
  ): Promise<StaffReportDetailDTO> {
    if (!staffHasPermission(staff, 'cases:read_scoped')) {
      throw new AppError(
        403,
        'FORBIDDEN_PERMISSION',
        'You do not have permission to view case details.',
      );
    }

    const report = await this.repo.findReportById(reportId);
    if (!report) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Case not found.');
    }

    if (!staffCanAccessDepartment(staff, report.assignedDepartmentId)) {
      throw new AppError(
        403,
        'DEPARTMENT_SCOPE_FORBIDDEN',
        'You are not authorized to access cases outside your department.',
      );
    }

    const [events, evidence] = await Promise.all([
      this.repo.findEventsForReport(report.id),
      this.repo.findEvidenceForReport(report.id),
    ]);

    return {
      ...toStaffReportSummaryDTO(report),
      description: report.description,
      observedAt: report.observedAt ? report.observedAt.toISOString() : null,
      location: {
        label: report.locationText,
        latitude: report.latitude,
        longitude: report.longitude,
        precision: 'APPROXIMATE',
      },
      resolutionSummary: report.resolutionSummary,
      reporter: {
        identityVisible: false,
      },
      allowedTransitions: getAllowedTransitionOptions(report.status, staff.roles),
      evidence: evidence.map((e) => ({
        id: e.id,
        originalFilename: e.originalFilename,
        mimeType: e.mimeType,
        sizeBytes: Number(e.sizeBytes),
        moderationStatus: e.moderationStatus,
        uploadedAt: e.uploadedAt.toISOString(),
      })),
      events: events.map(toCaseEventDTO),
    };
  }

  async updateStatus(
    staff: StaffContext,
    reportId: string,
    input: UpdateCaseStatusInput,
  ): Promise<{ report: StaffReportSummaryDTO; event: CaseEventDTO }> {
    const report = await this.repo.findReportById(reportId);
    if (!report) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Case not found.');
    }

    if (!staffCanAccessDepartment(staff, report.assignedDepartmentId)) {
      throw new AppError(
        403,
        'DEPARTMENT_SCOPE_FORBIDDEN',
        'You are not authorized to update cases outside your department.',
      );
    }

    if (!isRoleAllowedForTransition(report.status, input.status, staff.roles)) {
      throw new AppError(
        403,
        'FORBIDDEN_STATUS_TRANSITION',
        'Your role is not permitted to perform this status transition.',
      );
    }

    if (!isTransitionAllowed(report.status, input.status)) {
      throw new AppError(
        400,
        'INVALID_STATUS_TRANSITION',
        `Cannot transition case from ${report.status} to ${input.status}.`,
      );
    }

    if (input.status === 'ASSIGNED' && !report.assignedDepartmentId) {
      throw new AppError(
        400,
        'ASSIGNMENT_REQUIRED',
        'Assign the case to a department before moving its status to ASSIGNED.',
      );
    }

    const trimmedNote = input.note?.trim() || null;
    if (isNoteRequiredForStatus(input.status) && (!trimmedNote || trimmedNote.length < 5)) {
      throw new AppError(
        400,
        'TRANSITION_NOTE_REQUIRED',
        `A clear note or reason (minimum 5 characters) is required when moving to ${input.status}.`,
      );
    }

    const eventType =
      input.status === 'NEEDS_INFORMATION' ? 'CLARIFICATION_REQUESTED' : 'STATUS_CHANGED';

    const auditAction =
      input.status === 'RESOLVED'
        ? 'CASE_RESOLVED'
        : input.status === 'REJECTED'
          ? 'CASE_REJECTED'
          : input.status === 'REOPENED'
            ? 'CASE_REOPENED'
            : input.status === 'ESCALATED'
              ? 'CASE_ESCALATED'
              : 'CASE_STATUS_CHANGED';

    const result = await this.repo.transitionStatusWithEvent({
      reportId: report.id,
      actorUserId: staff.userId,
      fromStatus: report.status,
      toStatus: input.status,
      eventType,
      note: trimmedNote,
      isPublic: input.isPublic,
      resolutionSummary: input.status === 'RESOLVED' ? trimmedNote : undefined,
      auditAction,
      auditMetadata: {
        fromStatus: report.status,
        toStatus: input.status,
      },
    });

    return {
      report: toStaffReportSummaryDTO(result.report),
      event: toCaseEventDTO(result.event),
    };
  }

  async assignCase(
    staff: StaffContext,
    reportId: string,
    input: AssignCaseInput,
  ): Promise<{ report: StaffReportSummaryDTO; event: CaseEventDTO }> {
    const report = await this.repo.findReportById(reportId);
    if (!report) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Case not found.');
    }

    const isDepartmentChange =
      report.assignedDepartmentId !== null &&
      report.assignedDepartmentId !== input.departmentId;
    const nextReviewerId =
      input.reviewerId === undefined ? report.assignedReviewerId : input.reviewerId;
    const isReviewerChange =
      report.assignedReviewerId !== null &&
      report.assignedReviewerId !== nextReviewerId;
    const isReassignment = isDepartmentChange || isReviewerChange;

    if (isDepartmentChange && !staffHasPermission(staff, 'cases:reassign')) {
      throw new AppError(
        403,
        'FORBIDDEN_REASSIGNMENT',
        'You do not have permission to reassign cases to another department.',
      );
    }

    if (!isDepartmentChange && !staffCanAccessDepartment(staff, report.assignedDepartmentId)) {
      if (!staffHasPermission(staff, 'cases:reassign')) {
        throw new AppError(
          403,
          'DEPARTMENT_SCOPE_FORBIDDEN',
          'You are not authorized to assign cases outside your department.',
        );
      }
    }

    const trimmedReason = input.reason?.trim() || null;
    if (isReassignment && (!trimmedReason || trimmedReason.length < 5)) {
      throw new AppError(
        400,
        'REASSIGNMENT_REASON_REQUIRED',
        'A reason (minimum 5 characters) is required when reassigning a case.',
      );
    }

    const targetActive = await this.repo.isDepartmentActive(input.departmentId);
    if (!targetActive) {
      throw new AppError(
        400,
        'INVALID_DEPARTMENT',
        'Target department does not exist or is inactive.',
      );
    }

    if (nextReviewerId) {
      const reviewerEligible = await this.repo.isReviewerEligibleForDepartment(
        nextReviewerId,
        input.departmentId,
      );
      if (!reviewerEligible) {
        throw new AppError(
          400,
          'INELIGIBLE_REVIEWER',
          'Selected reviewer must be an active staff member assigned to the target department.',
        );
      }
    }

    const result = await this.repo.assignReportWithEvent({
      reportId: report.id,
      actorUserId: staff.userId,
      departmentId: input.departmentId,
      reviewerId: nextReviewerId,
      previousDepartmentId: report.assignedDepartmentId,
      reason: trimmedReason,
      isReassignment,
    });

    return {
      report: toStaffReportSummaryDTO(result.report),
      event: toCaseEventDTO(result.event),
    };
  }

  async addNote(
    staff: StaffContext,
    reportId: string,
    input: AddCaseNoteInput,
  ): Promise<CaseEventDTO> {
    if (!staffHasPermission(staff, 'cases:add_note')) {
      throw new AppError(
        403,
        'FORBIDDEN_PERMISSION',
        'You do not have permission to add case notes.',
      );
    }

    const report = await this.repo.findReportById(reportId);
    if (!report) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Case not found.');
    }

    if (!staffCanAccessDepartment(staff, report.assignedDepartmentId)) {
      throw new AppError(
        403,
        'DEPARTMENT_SCOPE_FORBIDDEN',
        'You are not authorized to add notes to cases outside your department.',
      );
    }

    const event = await this.repo.addNoteWithEvent({
      reportId: report.id,
      actorUserId: staff.userId,
      note: input.note,
      isPublic: input.isPublic,
      eventType: 'NOTE_ADDED',
    });

    return toCaseEventDTO(event);
  }

  /**
   * Authorizes short-lived evidence access without ever returning raw storage keys.
   * Blocks REJECTED (restricted/unsafe) evidence for ordinary department reviewers.
   */
  async requestEvidenceAccess(
    staff: StaffContext,
    reportId: string,
    input: EvidenceAccessRequestInput,
  ): Promise<{ evidenceId: string; url: string; expiresAt: string }> {
    const report = await this.repo.findReportById(reportId);
    if (!report) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Case not found.');
    }

    const canModerate = staffHasPermission(staff, 'moderation:review');
    if (!canModerate && !staffCanAccessDepartment(staff, report.assignedDepartmentId)) {
      throw new AppError(
        403,
        'DEPARTMENT_SCOPE_FORBIDDEN',
        'You are not authorized to access evidence for this case.',
      );
    }

    const evidenceList = await this.repo.findEvidenceForReport(report.id);
    const evidence = evidenceList.find((e) => e.id === input.evidenceId);
    if (!evidence) {
      throw new AppError(404, 'EVIDENCE_NOT_FOUND', 'Evidence item not found on this case.');
    }

    if (evidence.moderationStatus === 'REJECTED' && !canModerate) {
      throw new AppError(
        403,
        'EVIDENCE_RESTRICTED',
        'This evidence item has been restricted by moderation and cannot be viewed.',
      );
    }

    await this.auditService?.record({
      actorUserId: staff.userId,
      action: 'EVIDENCE_ACCESS_REQUESTED',
      resourceType: 'EVIDENCE',
      resourceId: evidence.id,
      reason: input.reason,
      metadata: {
        reportId: report.id,
        moderationStatus: evidence.moderationStatus,
      },
    });

    if (!this.evidenceStorage) {
      throw new AppError(
        503,
        'STORAGE_NOT_CONFIGURED',
        'Private evidence storage adapter is not configured yet.',
      );
    }

    const signed = await this.evidenceStorage.createSignedReadUrl({
      evidenceId: evidence.id,
      reportId: report.id,
      ttlSeconds: 300,
    });

    return {
      evidenceId: evidence.id,
      url: signed.url,
      expiresAt: signed.expiresAt,
    };
  }
}
