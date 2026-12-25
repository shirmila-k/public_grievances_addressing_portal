import type {
  MarkAllReadResponse,
  MarkReadResponse,
  NotificationItem,
  NotificationsListResponse,
  UnreadCountResponse,
} from '@/types';
import { apiClient } from './api';

export const notificationService = {
  async listNotifications(params: {
    filter?: 'all' | 'unread';
    limit?: number;
  } = {}): Promise<{ notifications: NotificationItem[]; unreadCount: number }> {
    const response = await apiClient.get<NotificationsListResponse>('/notifications', {
      params: {
        filter: params.filter ?? 'all',
        limit: params.limit ?? 50,
      },
    });
    return response.data.data;
  },

  async getUnreadCount(): Promise<number> {
    const response = await apiClient.get<UnreadCountResponse>(
      '/notifications/unread-count',
    );
    return response.data.data.unreadCount;
  },

  async markAsRead(notificationId: string): Promise<{
    notification: NotificationItem;
    unreadCount: number;
  }> {
    const response = await apiClient.patch<MarkReadResponse>(
      `/notifications/${encodeURIComponent(notificationId)}/read`,
    );
    return response.data.data;
  },

  async markAllAsRead(): Promise<number> {
    const response = await apiClient.patch<MarkAllReadResponse>(
      '/notifications/read-all',
    );
    return response.data.data.unreadCount;
  },
};
