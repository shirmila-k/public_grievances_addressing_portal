import type { ReportIssueFormValues } from '@/schemas';
import type {
  ConfidentialityMode,
  CreatedReportSummary,
  CreateReportResponse,
  EvidenceAccessLinkResponse,
  ListMyReportsResponse,
  OwnerReportItem,
  OwnerReportResponse,
  PaginationMeta,
  ReportStatusFilter,
} from '@/types';
import { apiClient } from './api';

export interface ListMyReportsParams {
  page?: number;
  pageSize?: number;
  status?: ReportStatusFilter;
  search?: string;
}

export const reportService = {
  async submitReport(
    values: ReportIssueFormValues,
    files: File[],
  ): Promise<CreatedReportSummary> {
    if (files.length === 0) {
      const response = await apiClient.post<CreateReportResponse>('/reports', {
        title: values.title,
        categoryCode: values.categoryCode,
        description: values.description,
        locationText: values.locationText,
        latitude: values.latitude,
        longitude: values.longitude,
        socialMediaUrl: values.socialMediaUrl || undefined,
        additionalNotes: values.additionalNotes || undefined,
        confidentialityMode: values.confidentialityMode,
      });
      return response.data.data;
    }

    const formData = new FormData();
    formData.append('title', values.title);
    formData.append('categoryCode', values.categoryCode);
    formData.append('description', values.description);
    formData.append('locationText', values.locationText);
    formData.append('latitude', String(values.latitude));
    formData.append('longitude', String(values.longitude));
    formData.append('confidentialityMode', values.confidentialityMode);
    if (values.socialMediaUrl) {
      formData.append('socialMediaUrl', values.socialMediaUrl);
    }
    if (values.additionalNotes) {
      formData.append('additionalNotes', values.additionalNotes);
    }
    for (const file of files) {
      formData.append('evidence', file);
    }

    const response = await apiClient.post<CreateReportResponse>('/reports', formData);
    return response.data.data;
  },

  async listMyReports(params: ListMyReportsParams = {}): Promise<{
    reports: OwnerReportItem[];
    pagination: PaginationMeta;
  }> {
    const response = await apiClient.get<ListMyReportsResponse>('/reports/mine', {
      params: {
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 10,
        status: params.status ?? 'ALL',
        search: params.search?.trim() || undefined,
      },
    });
    return response.data.data;
  },

  async getMyReport(publicReference: string): Promise<OwnerReportItem> {
    const response = await apiClient.get<OwnerReportResponse>(
      `/reports/${encodeURIComponent(publicReference)}`,
    );
    return response.data.data.report;
  },

  async updateConfidentiality(
    publicReference: string,
    confidentialityMode: ConfidentialityMode,
  ): Promise<OwnerReportItem> {
    const response = await apiClient.patch<OwnerReportResponse>(
      `/reports/${encodeURIComponent(publicReference)}/confidentiality`,
      { confidentialityMode },
    );
    return response.data.data.report;
  },

  async requestEvidenceAccess(
    publicReference: string,
    evidenceId: string,
  ): Promise<EvidenceAccessLinkResponse['data']> {
    const response = await apiClient.post<EvidenceAccessLinkResponse>(
      `/reports/${encodeURIComponent(publicReference)}/evidence/${encodeURIComponent(evidenceId)}/access`,
    );
    return response.data.data;
  },
};
