export type NotificationEventType =
  | 'COMPLAINT_SUBMITTED'
  | 'RECEIVED_FOR_REVIEW'
  | 'ASSIGNED_TO_DEPARTMENT'
  | 'STATUS_CHANGED'
  | 'INFO_REQUESTED'
  | 'COMPLAINT_RESOLVED'
  | 'COMPLAINT_REOPENED';

export interface NotificationRecord {
  id: string;
  recipientUserId: string;
  reportReference: string;
  eventType: NotificationEventType;
  title: string;
  message: string;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}

/**
 * Citizen-facing notification DTO.
 * Explicitly omits `recipientUserId` and never includes internal department notes.
 */
export interface NotificationDTO {
  id: string;
  complaintReference: string;
  eventType: NotificationEventType;
  title: string;
  message: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export function toNotificationDTO(record: NotificationRecord): NotificationDTO {
  return {
    id: record.id,
    complaintReference: record.reportReference,
    eventType: record.eventType,
    title: record.title,
    message: record.message,
    isRead: record.isRead,
    readAt: record.readAt ? record.readAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
  };
}
