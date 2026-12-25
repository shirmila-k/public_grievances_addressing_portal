import crypto from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import type {
  NotificationEventType,
  NotificationRecord,
} from './notifications.types.js';

export interface CreateNotificationData {
  recipientUserId: string;
  reportReference: string;
  eventType: NotificationEventType;
  title: string;
  message: string;
}

export interface NotificationsRepository {
  create(data: CreateNotificationData): Promise<NotificationRecord>;
  listForRecipient(params: {
    recipientUserId: string;
    unreadOnly: boolean;
    limit: number;
  }): Promise<NotificationRecord[]>;
  countUnread(recipientUserId: string): Promise<number>;
  markAsReadForRecipient(
    notificationId: string,
    recipientUserId: string,
    readAt: Date,
  ): Promise<NotificationRecord | null>;
  markAllAsReadForRecipient(recipientUserId: string, readAt: Date): Promise<number>;
}

export class PrismaNotificationsRepository implements NotificationsRepository {
  private readonly db: PrismaClient;

  constructor(db: PrismaClient) {
    this.db = db;
  }

  async create(data: CreateNotificationData): Promise<NotificationRecord> {
    const created = await this.db.notification.create({
      data: {
        recipientUserId: data.recipientUserId,
        reportReference: data.reportReference,
        eventType: data.eventType,
        title: data.title,
        message: data.message,
      },
    });
    return {
      ...created,
      eventType: created.eventType as NotificationEventType,
    };
  }

  async listForRecipient(params: {
    recipientUserId: string;
    unreadOnly: boolean;
    limit: number;
  }): Promise<NotificationRecord[]> {
    const rows = await this.db.notification.findMany({
      where: {
        recipientUserId: params.recipientUserId,
        ...(params.unreadOnly ? { isRead: false } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: params.limit,
    });
    return rows.map((row) => ({
      ...row,
      eventType: row.eventType as NotificationEventType,
    }));
  }

  async countUnread(recipientUserId: string): Promise<number> {
    return this.db.notification.count({
      where: { recipientUserId, isRead: false },
    });
  }

  async markAsReadForRecipient(
    notificationId: string,
    recipientUserId: string,
    readAt: Date,
  ): Promise<NotificationRecord | null> {
    const existing = await this.db.notification.findFirst({
      where: { id: notificationId, recipientUserId },
    });
    if (!existing) return null;

    const updated = await this.db.notification.update({
      where: { id: existing.id },
      data: {
        isRead: true,
        readAt: existing.readAt ?? readAt,
      },
    });
    return {
      ...updated,
      eventType: updated.eventType as NotificationEventType,
    };
  }

  async markAllAsReadForRecipient(
    recipientUserId: string,
    readAt: Date,
  ): Promise<number> {
    const result = await this.db.notification.updateMany({
      where: { recipientUserId, isRead: false },
      data: { isRead: true, readAt },
    });
    return result.count;
  }
}

/**
 * Test-only in-memory notification store.
 */
export class InMemoryNotificationsRepository implements NotificationsRepository {
  public notifications: NotificationRecord[] = [];

  async create(data: CreateNotificationData): Promise<NotificationRecord> {
    const record: NotificationRecord = {
      id: crypto.randomUUID(),
      recipientUserId: data.recipientUserId,
      reportReference: data.reportReference,
      eventType: data.eventType,
      title: data.title,
      message: data.message,
      isRead: false,
      readAt: null,
      createdAt: new Date(),
    };
    this.notifications.push(record);
    return record;
  }

  async listForRecipient(params: {
    recipientUserId: string;
    unreadOnly: boolean;
    limit: number;
  }): Promise<NotificationRecord[]> {
    return this.notifications
      .filter(
        (n) =>
          n.recipientUserId === params.recipientUserId &&
          (!params.unreadOnly || !n.isRead),
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, params.limit);
  }

  async countUnread(recipientUserId: string): Promise<number> {
    return this.notifications.filter(
      (n) => n.recipientUserId === recipientUserId && !n.isRead,
    ).length;
  }

  async markAsReadForRecipient(
    notificationId: string,
    recipientUserId: string,
    readAt: Date,
  ): Promise<NotificationRecord | null> {
    const target = this.notifications.find(
      (n) => n.id === notificationId && n.recipientUserId === recipientUserId,
    );
    if (!target) return null;
    target.isRead = true;
    target.readAt = target.readAt ?? readAt;
    return target;
  }

  async markAllAsReadForRecipient(
    recipientUserId: string,
    readAt: Date,
  ): Promise<number> {
    let count = 0;
    for (const item of this.notifications) {
      if (item.recipientUserId === recipientUserId && !item.isRead) {
        item.isRead = true;
        item.readAt = readAt;
        count += 1;
      }
    }
    return count;
  }
}
