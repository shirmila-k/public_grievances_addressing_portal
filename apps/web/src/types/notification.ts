export type NotificationEventType =
  | 'COMPLAINT_SUBMITTED'
  | 'RECEIVED_FOR_REVIEW'
  | 'ASSIGNED_TO_DEPARTMENT'
  | 'STATUS_CHANGED'
  | 'INFO_REQUESTED'
  | 'COMPLAINT_RESOLVED'
  | 'COMPLAINT_REOPENED';

export interface NotificationItem {
  id: string;
  complaintReference: string;
  eventType: NotificationEventType;
  title: string;
  message: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsListResponse {
  data: {
    notifications: NotificationItem[];
    unreadCount: number;
  };
}

export interface UnreadCountResponse {
  data: {
    unreadCount: number;
  };
}

export interface MarkReadResponse {
  data: {
    notification: NotificationItem;
    unreadCount: number;
  };
}

export interface MarkAllReadResponse {
  data: {
    updatedCount: number;
    unreadCount: number;
    message: string;
  };
}
