import type { CitizenDashboardData, CitizenDashboardResponse } from '@/types';
import { apiClient } from './api';

export const dashboardService = {
  async getDashboard(): Promise<CitizenDashboardData> {
    const response = await apiClient.get<CitizenDashboardResponse>('/citizen/dashboard');
    return response.data.data;
  },
};
