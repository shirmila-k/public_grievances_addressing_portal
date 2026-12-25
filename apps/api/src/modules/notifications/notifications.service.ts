import { AppError } from '../../lib/errors.js';
import type { NotificationsRepository } from './notifications.repository.js';
import {
  type NotificationDTO,
  type NotificationEventType,
  toNotificationDTO,
} from './notifications.types.js';

export interface NotificationTemplateInput {
  recipientUserId: string;
  reportReference: string;
  eventType: NotificationEventType;
  /** Optional citizen-visible detail (NEVER pass private internal staff notes). */
  publicDetail?: string;
}

function buildSafeNotificationCopy(
  eventType: NotificationEventType,
  reportReference: string,
  publicDetail?: string,
): { title: string; message: string } {
  const detailSuffix = publicDetail ? ` ${publicDetail.trim()}` : '';

  switch (eventType) {
    case 'COMPLAINT_SUBMITTED':
      return {
        title: 'Complaint submitted successfully',
        message: `Your report ${reportReference} has been received by CivicSignal.${detailSuffix}`.slice(
          0,
          600,
        ),
      };
    case 'RECEIVED_FOR_REVIEW':
      return {
        title: 'Complaint received for review',
        message: `Your report ${reportReference} is now queued for initial review.${detailSuffix}`.slice(
          0,
          600,
        ),
      };
    case 'ASSIGNED_TO_DEPARTMENT':
      return {
        title: 'Complaint assigned to a department',
        message: `Your report ${reportReference} has been assigned for handling.${detailSuffix}`.slice(
          0,
          600,
        ),
      };
    case 'STATUS_CHANGED':
      return {
        title: 'Complaint status updated',
        message: `The status of report ${reportReference} has been updated.${detailSuffix}`.slice(
          0,
          600,
        ),
      };
    case 'INFO_REQUESTED':
      return {
        title: 'Additional information requested',
        message: `More information was requested for report ${reportReference}.${detailSuffix}`.slice(
          0,
          600,
        ),
      };
    case 'COMPLAINT_RESOLVED':
      return {
        title: 'Complaint resolved',
        message: `Your report ${reportReference} has been marked Resolved.${detailSuffix}`.slice(
          0,
          600,
        ),
      };
    case 'COMPLAINT_REOPENED':
      return {
        title: 'Complaint reopened',
        message: `Your report ${reportReference} has been reopened for further review.${detailSuffix}`.slice(
          0,
          600,
        ),
      };
  }
}

export class NotificationsService {
  private readonly repo: NotificationsRepository;

  constructor(repo: NotificationsRepository) {
    this.repo = repo;
  }

  /**
   * Reusable helper for both Developer A (report submission) and Developer B
   * (workflow status changes) to emit citizen-safe in-app notifications.
   */
  async createNotificationForEvent(
    input: NotificationTemplateInput,
  ): Promise<NotificationDTO> {
    const copy = buildSafeNotificationCopy(
      input.eventType,
      input.reportReference,
      input.publicDetail,
    );

    const record = await this.repo.create({
      recipientUserId: input.recipientUserId,
      reportReference: input.reportReference,
      eventType: input.eventType,
      title: copy.title,
      message: copy.message,
    });

    return toNotificationDTO(record);
  }

  async listNotifications(params: {
    userId: string;
    unreadOnly?: boolean;
    limit?: number;
  }): Promise<{ notifications: NotificationDTO[]; unreadCount: number }> {
    const safeLimit = Math.min(Math.max(params.limit ?? 50, 1), 100);
    const [records, unreadCount] = await Promise.all([
      this.repo.listForRecipient({
        recipientUserId: params.userId,
        unreadOnly: Boolean(params.unreadOnly),
        limit: safeLimit,
      }),
      this.repo.countUnread(params.userId),
    ]);

    return {
      notifications: records.map(toNotificationDTO),
      unreadCount,
    };
  }

  async getUnreadCount(userId: string): Promise<number> {
    return this.repo.countUnread(userId);
  }

  async markAsRead(params: {
    notificationId: string;
    userId: string;
  }): Promise<NotificationDTO> {
    const updated = await this.repo.markAsReadForRecipient(
      params.notificationId,
      params.userId,
      new Date(),
    );
    if (!updated) {
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found.');
    }
    return toNotificationDTO(updated);
  }

  async markAllAsRead(userId: string): Promise<{ updatedCount: number }> {
    const updatedCount = await this.repo.markAllAsReadForRecipient(userId, new Date());
    return { updatedCount };
  }
}
