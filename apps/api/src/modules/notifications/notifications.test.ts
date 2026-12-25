import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import type { EmailService } from '../../lib/email.js';
import { LocalPrivateStorage } from '../../lib/storage.js';
import { AuthService } from '../auth/auth.service.js';
import { InMemoryAuthRepository } from '../auth/in-memory-auth.repository.js';
import { InMemoryReportsRepository } from '../reports/in-memory-reports.repository.js';
import { ReportsService } from '../reports/reports.service.js';
import { InMemoryNotificationsRepository } from './notifications.repository.js';
import { NotificationsService } from './notifications.service.js';
import type { NotificationEventType } from './notifications.types.js';

describe('CivicSignal Phase 8 — Citizen Notifications API', () => {
  let tempStorageDir: string;
  let notificationsService: NotificationsService;
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'civicsignal-p8-'));
    const authRepo = new InMemoryAuthRepository();
    const mockEmail: EmailService = { async sendPasswordResetEmail() {} };
    const authService = new AuthService(authRepo, mockEmail);

    const notificationsRepo = new InMemoryNotificationsRepository();
    notificationsService = new NotificationsService(notificationsRepo);

    const reportsRepo = new InMemoryReportsRepository();
    const storage = new LocalPrivateStorage(tempStorageDir);
    const reportsService = new ReportsService(
      reportsRepo,
      storage,
      undefined,
      undefined,
      notificationsService,
    );

    app = createApp({ authService, reportsService, notificationsService });
  });

  afterEach(async () => {
    await fs.rm(tempStorageDir, { recursive: true, force: true });
  });

  async function registerCitizen(email: string, fullName: string) {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/v1/auth/csrf').expect(200);
    const csrfToken = csrfRes.body.data.csrfToken as string;

    const regRes = await agent
      .post('/api/v1/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send({
        fullName,
        email,
        mobileNumber: '+91 98765 43210',
        password: 'StrongPassword!1',
        confirmPassword: 'StrongPassword!1',
        acceptPrivacyPolicy: true,
      })
      .expect(201);

    return {
      agent,
      csrfToken,
      userId: regRes.body.data.user.id as string,
    };
  }

  it('rejects unauthenticated access to notifications endpoints', async () => {
    await request(app).get('/api/v1/notifications').expect(401);
    await request(app).get('/api/v1/notifications/unread-count').expect(401);
  });

  it('creates notifications for all 7 events, supports read/unread, and enforces strict citizen isolation', async () => {
    const alice = await registerCitizen('alice.demo@example.com', 'Alice Demo');
    const bob = await registerCitizen('bob.demo@example.com', 'Bob Demo');

    // Event 1: Automatically created on report submission
    const reportRes = await alice.agent
      .post('/api/v1/reports')
      .set('X-CSRF-Token', alice.csrfToken)
      .send({
        title: 'Water leakage near Main Square',
        categoryCode: 'WATER_LEAKAGE',
        description:
          'Steady water leakage from a public pipe causing puddles along the walkway.',
        locationText: 'Main Square Zone 3',
        latitude: 12.9716,
        longitude: 77.5946,
        confidentialityMode: 'NORMAL',
      })
      .expect(201);

    const ref = reportRes.body.data.publicReference as string;

    // Events 2–7 emitted via reusable service hook
    const followUpEvents: NotificationEventType[] = [
      'RECEIVED_FOR_REVIEW',
      'ASSIGNED_TO_DEPARTMENT',
      'STATUS_CHANGED',
      'INFO_REQUESTED',
      'COMPLAINT_RESOLVED',
      'COMPLAINT_REOPENED',
    ];
    for (const eventType of followUpEvents) {
      await notificationsService.createNotificationForEvent({
        recipientUserId: alice.userId,
        reportReference: ref,
        eventType,
      });
    }

    // Bob has his own single notification
    await notificationsService.createNotificationForEvent({
      recipientUserId: bob.userId,
      reportReference: 'CS-BOB99999',
      eventType: 'COMPLAINT_SUBMITTED',
    });

    // Alice sees all 7 of hers (never recipientUserId, never Bob's)
    const aliceList = await alice.agent.get('/api/v1/notifications').expect(200);
    expect(aliceList.body.data.unreadCount).toBe(7);
    expect(aliceList.body.data.notifications).toHaveLength(7);
    expect(aliceList.body.data.notifications[0].recipientUserId).toBeUndefined();

    const firstId = aliceList.body.data.notifications[0].id as string;

    // Bob CANNOT mark Alice's notification as read (404)
    await bob.agent
      .patch(`/api/v1/notifications/${firstId}/read`)
      .set('X-CSRF-Token', bob.csrfToken)
      .expect(404);

    // Alice marks one notification as read
    const readOne = await alice.agent
      .patch(`/api/v1/notifications/${firstId}/read`)
      .set('X-CSRF-Token', alice.csrfToken)
      .expect(200);
    expect(readOne.body.data.notification.isRead).toBe(true);
    expect(readOne.body.data.unreadCount).toBe(6);

    // Filter unread returns 6 items
    const unreadOnly = await alice.agent
      .get('/api/v1/notifications?filter=unread')
      .expect(200);
    expect(unreadOnly.body.data.notifications).toHaveLength(6);

    // Bob marks all his read — must NOT affect Alice's unread count
    await bob.agent
      .patch('/api/v1/notifications/read-all')
      .set('X-CSRF-Token', bob.csrfToken)
      .expect(200);

    const aliceCountAfterBob = await alice.agent
      .get('/api/v1/notifications/unread-count')
      .expect(200);
    expect(aliceCountAfterBob.body.data.unreadCount).toBe(6);

    // Alice marks all her notifications read
    const markAllRes = await alice.agent
      .patch('/api/v1/notifications/read-all')
      .set('X-CSRF-Token', alice.csrfToken)
      .expect(200);
    expect(markAllRes.body.data.unreadCount).toBe(0);
    expect(markAllRes.body.data.updatedCount).toBe(6);
  });
});
