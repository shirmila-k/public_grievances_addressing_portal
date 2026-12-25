import type { ModerationStatus, Priority, ReportStatus } from '@/types/common';
import type {
  AdminAnalyticsSummary,
  AdminRoutingRule,
  AdminStaffRoleRecord,
  AuditLogEntry,
  AuditLogListParams,
  ModerationQueueEvidence,
  ModerationQueueReport,
  ModerationReasonCategory,
  RoutingSuggestion,
  StaffCaseEvent,
  StaffCategory,
  StaffDashboardSummary,
  StaffDepartment,
  StaffEligibleReviewer,
  StaffIdentity,
  StaffPagination,
  StaffReportDetail,
  StaffReportListParams,
  StaffReportSummary,
  StaffRole,
} from '@/types/staff';
import { apiClient } from './api';

export const staffService = {
  async getMe(): Promise<StaffIdentity> {
    const res = await apiClient.get<{ data: StaffIdentity }>('/staff/me');
    return res.data.data;
  },

  async getDashboardSummary(): Promise<StaffDashboardSummary> {
    const res = await apiClient.get<{ data: { summary: StaffDashboardSummary } }>(
      '/staff/dashboard/summary',
    );
    return res.data.data.summary;
  },

  async getDepartments(): Promise<StaffDepartment[]> {
    const res = await apiClient.get<{ data: { departments: StaffDepartment[] } }>(
      '/staff/departments',
    );
    return res.data.data.departments;
  },

  async getCategories(): Promise<StaffCategory[]> {
    const res = await apiClient.get<{ data: { categories: StaffCategory[] } }>(
      '/staff/categories',
    );
    return res.data.data.categories;
  },

  async listReports(
    params: StaffReportListParams,
  ): Promise<{ items: StaffReportSummary[]; pagination: StaffPagination }> {
    const query: Record<string, string | number> = {
      page: params.page ?? 1,
      limit: params.limit ?? 10,
    };
    if (params.status) query.status = params.status;
    if (params.categoryCode) query.categoryCode = params.categoryCode;
    if (params.departmentId) query.departmentId = params.departmentId;
    if (params.priority) query.priority = params.priority;
    if (params.search?.trim()) query.search = params.search.trim();
    if (params.from) query.from = new Date(`${params.from}T00:00:00.000Z`).toISOString();
    if (params.to) query.to = new Date(`${params.to}T23:59:59.999Z`).toISOString();

    const res = await apiClient.get<{
      data: { items: StaffReportSummary[]; pagination: StaffPagination };
    }>('/staff/reports', { params: query });
    return res.data.data;
  },

  async getReportDetail(id: string): Promise<StaffReportDetail> {
    const res = await apiClient.get<{ data: { report: StaffReportDetail } }>(
      `/staff/reports/${encodeURIComponent(id)}`,
    );
    return res.data.data.report;
  },

  async getEligibleReviewers(departmentId: string): Promise<StaffEligibleReviewer[]> {
    const res = await apiClient.get<{ data: { reviewers: StaffEligibleReviewer[] } }>(
      '/staff/reports/eligible-reviewers',
      { params: { departmentId } },
    );
    return res.data.data.reviewers;
  },

  async updateStatus(
    reportId: string,
    payload: { status: ReportStatus; note?: string; isPublic: boolean },
  ): Promise<{ report: StaffReportSummary; event: StaffCaseEvent }> {
    const res = await apiClient.patch<{
      data: { report: StaffReportSummary; event: StaffCaseEvent };
    }>(`/staff/reports/${encodeURIComponent(reportId)}/status`, payload);
    return res.data.data;
  },

  async assignCase(
    reportId: string,
    payload: { departmentId: string; reviewerId: string | null; reason?: string },
  ): Promise<{ report: StaffReportSummary; event: StaffCaseEvent }> {
    const res = await apiClient.patch<{
      data: { report: StaffReportSummary; event: StaffCaseEvent };
    }>(`/staff/reports/${encodeURIComponent(reportId)}/assignment`, payload);
    return res.data.data;
  },

  async addNote(
    reportId: string,
    payload: { note: string; isPublic: boolean },
  ): Promise<StaffCaseEvent> {
    const res = await apiClient.post<{ data: { event: StaffCaseEvent } }>(
      `/staff/reports/${encodeURIComponent(reportId)}/notes`,
      payload,
    );
    return res.data.data.event;
  },

  // Admin: Departments, Categories & Role Assignments
  async listAdminDepartments(): Promise<StaffDepartment[]> {
    const res = await apiClient.get<{ data: { departments: StaffDepartment[] } }>(
      '/admin/departments',
    );
    return res.data.data.departments;
  },

  async createDepartment(payload: {
    name: string;
    jurisdictionCode: string;
    isActive?: boolean;
  }): Promise<StaffDepartment> {
    const res = await apiClient.post<{ data: { department: StaffDepartment } }>(
      '/admin/departments',
      payload,
    );
    return res.data.data.department;
  },

  async updateDepartment(
    id: string,
    payload: Partial<{ name: string; jurisdictionCode: string; isActive: boolean }>,
  ): Promise<StaffDepartment> {
    const res = await apiClient.patch<{ data: { department: StaffDepartment } }>(
      `/admin/departments/${encodeURIComponent(id)}`,
      payload,
    );
    return res.data.data.department;
  },

  async listAdminCategories(): Promise<StaffCategory[]> {
    const res = await apiClient.get<{ data: { categories: StaffCategory[] } }>(
      '/admin/categories',
    );
    return res.data.data.categories;
  },

  async listStaffRoles(): Promise<AdminStaffRoleRecord[]> {
    const res = await apiClient.get<{ data: { roleAssignments: AdminStaffRoleRecord[] } }>(
      '/admin/staff-roles',
    );
    return res.data.data.roleAssignments;
  },

  async assignStaffRole(payload: {
    userId: string;
    departmentId: string | null;
    role: StaffRole;
    reason: string;
  }): Promise<AdminStaffRoleRecord> {
    const res = await apiClient.post<{ data: { roleAssignment: AdminStaffRoleRecord } }>(
      '/admin/staff-roles',
      payload,
    );
    return res.data.data.roleAssignment;
  },

  async revokeStaffRole(id: string, reason: string): Promise<void> {
    await apiClient.delete(`/admin/staff-roles/${encodeURIComponent(id)}`, {
      data: { reason },
    });
  },

  // Admin: Routing Rules
  async listRoutingRules(): Promise<AdminRoutingRule[]> {
    const res = await apiClient.get<{ data: { routingRules: AdminRoutingRule[] } }>(
      '/admin/routing-rules',
    );
    return res.data.data.routingRules;
  },

  async createRoutingRule(payload: {
    categoryId: string;
    departmentId: string;
    jurisdictionCode?: string | null;
    priorityOverride?: Priority | null;
    sortOrder?: number;
    isActive?: boolean;
  }): Promise<AdminRoutingRule> {
    const res = await apiClient.post<{ data: { routingRule: AdminRoutingRule } }>(
      '/admin/routing-rules',
      payload,
    );
    return res.data.data.routingRule;
  },

  async updateRoutingRule(
    id: string,
    payload: Partial<{
      departmentId: string;
      jurisdictionCode: string | null;
      priorityOverride: Priority | null;
      sortOrder: number;
      isActive: boolean;
    }>,
  ): Promise<AdminRoutingRule> {
    const res = await apiClient.patch<{ data: { routingRule: AdminRoutingRule } }>(
      `/admin/routing-rules/${encodeURIComponent(id)}`,
      payload,
    );
    return res.data.data.routingRule;
  },

  async suggestRouting(
    categoryId: string,
    jurisdictionCode?: string,
  ): Promise<RoutingSuggestion> {
    const res = await apiClient.get<{ data: { suggestion: RoutingSuggestion } }>(
      '/admin/routing-rules/suggest',
      {
        params: {
          categoryId,
          ...(jurisdictionCode?.trim()
            ? { jurisdictionCode: jurisdictionCode.trim().toUpperCase() }
            : {}),
        },
      },
    );
    return res.data.data.suggestion;
  },

  // Moderation
  async getModerationQueue(): Promise<{
    reports: ModerationQueueReport[];
    evidence: ModerationQueueEvidence[];
  }> {
    const res = await apiClient.get<{
      data: { reports: ModerationQueueReport[]; evidence: ModerationQueueEvidence[] };
    }>('/moderation/queue');
    return res.data.data;
  },

  async moderateReport(
    reportId: string,
    payload: {
      isFlagged?: boolean;
      moderationStatus: ModerationStatus;
      reasonCategory?: ModerationReasonCategory;
      reason: string;
    },
  ): Promise<ModerationQueueReport> {
    const res = await apiClient.patch<{ data: { report: ModerationQueueReport } }>(
      `/moderation/reports/${encodeURIComponent(reportId)}`,
      payload,
    );
    return res.data.data.report;
  },

  async moderateEvidence(
    evidenceId: string,
    payload: {
      moderationStatus: 'APPROVED' | 'REJECTED';
      reasonCategory?: ModerationReasonCategory;
      reason: string;
    },
  ): Promise<ModerationQueueEvidence> {
    const res = await apiClient.patch<{ data: { evidence: ModerationQueueEvidence } }>(
      `/moderation/evidence/${encodeURIComponent(evidenceId)}`,
      payload,
    );
    return res.data.data.evidence;
  },

  // Audit Logs
  async listAuditLogs(
    params: AuditLogListParams,
  ): Promise<{ items: AuditLogEntry[]; pagination: StaffPagination }> {
    const query: Record<string, string | number> = {
      page: params.page ?? 1,
      limit: params.limit ?? 20,
    };
    if (params.action?.trim()) query.action = params.action.trim();
    if (params.resourceType?.trim()) query.resourceType = params.resourceType.trim();
    if (params.actorUserId?.trim()) query.actorUserId = params.actorUserId.trim();
    if (params.from) query.from = new Date(`${params.from}T00:00:00.000Z`).toISOString();
    if (params.to) query.to = new Date(`${params.to}T23:59:59.999Z`).toISOString();

    const res = await apiClient.get<{
      data: { items: AuditLogEntry[]; pagination: StaffPagination };
    }>('/admin/audit-logs', { params: query });
    return res.data.data;
  },

  // Analytics
  async getAnalyticsSummary(params?: {
    from?: string;
    to?: string;
  }): Promise<AdminAnalyticsSummary> {
    const query: Record<string, string> = {};
    if (params?.from) query.from = new Date(`${params.from}T00:00:00.000Z`).toISOString();
    if (params?.to) query.to = new Date(`${params.to}T23:59:59.999Z`).toISOString();

    const res = await apiClient.get<{ data: { summary: AdminAnalyticsSummary } }>(
      '/admin/analytics/summary',
      { params: query },
    );
    return res.data.data.summary;
  },
};
