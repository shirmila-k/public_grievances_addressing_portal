import type { ReportStatus } from '@/types/common';
import type {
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
};
