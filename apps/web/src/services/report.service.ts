import type { ReportIssueFormValues } from '@/schemas';
import type { CreatedReportSummary, CreateReportResponse } from '@/types';
import { apiClient } from './api';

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
};
