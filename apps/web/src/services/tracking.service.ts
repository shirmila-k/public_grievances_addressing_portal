import type {
  RegenerateTokenResponse,
  TrackingResponse,
  TrackingViewData,
} from '@/types';
import { apiClient } from './api';

export const trackingService = {
  async getMyTracking(publicReference: string): Promise<TrackingViewData> {
    const response = await apiClient.get<TrackingResponse>(
      `/tracking/my/${encodeURIComponent(publicReference.trim().toUpperCase())}`,
    );
    return response.data.data.tracking;
  },

  async lookupWithToken(
    publicReference: string,
    trackingToken: string,
  ): Promise<TrackingViewData> {
    const response = await apiClient.post<TrackingResponse>('/tracking/lookup', {
      publicReference: publicReference.trim().toUpperCase(),
      trackingToken: trackingToken.trim(),
    });
    return response.data.data.tracking;
  },

  async regenerateToken(
    publicReference: string,
  ): Promise<RegenerateTokenResponse['data']> {
    const response = await apiClient.post<RegenerateTokenResponse>(
      `/tracking/my/${encodeURIComponent(publicReference.trim().toUpperCase())}/token`,
    );
    return response.data.data;
  },
};
