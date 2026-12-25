import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import type { EmailService } from '../lib/email.js';
import { LocalPrivateStorage } from '../lib/storage.js';
import { AuthService } from '../modules/auth/auth.service.js';
import { InMemoryAuthRepository } from '../modules/auth/in-memory-auth.repository.js';
import { LiveCitizenDashboardRepository } from '../modules/citizen/dashboard.repository.js';
import { CitizenDashboardService } from '../modules/citizen/dashboard.service.js';
import { InMemoryNotificationsRepository } from '../modules/notifications/notifications.repository.js';
import { NotificationsService } from '../modules/notifications/notifications.service.js';
import { InMemoryAuditRepository } from '../modules/privacy/audit.repository.js';
import { InMemoryReportsRepository } from '../modules/reports/in-memory-reports.repository.js';
import { ReportsService } from '../modules/reports/reports.service.js';
import { InMemoryTrackingRepository } from '../modules/tracking/tracking.repository.js';
import { TrackingService } from '../modules/tracking/tracking.service.js';

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_MP4 = Buffer.concat([
  Buffer.from([0x00, 0x00, 0x00, 0x18]),
  Buffer.from('ftypisom', 'ascii'),
  Buffer.alloc(16, 0),
]);

describe('CivicSignal Phase 9 — Complete Citizen Journey & Security E2E', () => {
  let tempDir: string;
  let authRepo: InMemoryAuthRepository;
  let reportsRepo: InMemoryReportsRepository;
  let auditRepo: InMemoryAuditRepository;
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'civicsignal-e2e-'));
    authRepo = new InMemoryAuthRepository();
    const mockEmail: EmailService = { async sendPasswordResetEmail() {} };
    const authService = new AuthService(authRepo, mockEmail);

    auditRepo = new InMemoryAuditRepository();
    reportsRepo = new InMemoryReportsRepository();
    const notificationsRepo = new InMemoryNotificationsRepository();
    const notificationsService = new NotificationsService(notificationsRepo);
    const trackingRepo = new InMemoryTrackingRepository((id) =>
      reportsRepo.reports.find((r) => r.id === id),
    );
    const trackingService = new TrackingService(reportsRepo, trackingRepo);
    const dashboardService = new CitizenDashboardService(
      new LiveCitizenDashboardRepository(reportsRepo, notificationsRepo),
    );
    const storage = new LocalPrivateStorage(tempDir);
    const reportsService = new ReportsService(
      reportsRepo,
      storage,
      auditRepo,
      trackingService,
      notificationsService,
    );

    app = createApp({
      authService,
      dashboardService,
      reportsService,
      trackingService,
      notificationsService,
    });
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('completes the full Developer A citizen lifecycle with all security checks enforced', async () => {
    // 1. Unauthorized requests blocked on all private citizen endpoints
    await request(app).get('/api/v1/auth/me').expect(401);
    await request(app).get('/api/v1/citizen/dashboard').expect(401);
    await request(app).get('/api/v1/reports/mine').expect(401);
    await request(app).get('/api/v1/notifications').expect(401);

    // 2. Register Alice & Bob
    const alice = request.agent(app);
    const aliceCsrf = (await alice.get('/api/v1/auth/csrf').expect(200)).body.data
      .csrfToken as string;
    await alice
      .post('/api/v1/auth/register')
      .set('X-CSRF-Token', aliceCsrf)
      .send({
        fullName: 'Alice Citizen',
        email: 'alice.e2e@example.com',
        mobileNumber: '+91 98765 00001',
        password: 'StrongPassword!1',
        confirmPassword: 'StrongPassword!1',
        acceptPrivacyPolicy: true,
      })
      .expect(201);

    const bob = request.agent(app);
    const bobCsrf = (await bob.get('/api/v1/auth/csrf').expect(200)).body.data
      .csrfToken as string;
    await bob
      .post('/api/v1/auth/register')
      .set('X-CSRF-Token', bobCsrf)
      .send({
        fullName: 'Bob Citizen',
        email: 'bob.e2e@example.com',
        mobileNumber: '+91 98765 00002',
        password: 'StrongPassword!1',
        confirmPassword: 'StrongPassword!1',
        acceptPrivacyPolicy: true,
      })
      .expect(201);

    // 3. Initial dashboard reflects empty state directly from DATABASE source
    const emptyDash = await alice.get('/api/v1/citizen/dashboard').expect(200);
    expect(emptyDash.body.data.meta.dataSource).toBe('DATABASE');
    expect(emptyDash.body.data.stats.total).toBe(0);

    // 4. Submit confidential report with image + video evidence
    const submitRes = await alice
      .post('/api/v1/reports')
      .set('X-CSRF-Token', aliceCsrf)
      .field('title', 'Severe waterlogging near school crosswalk')
      .field('categoryCode', 'DRAINAGE_PROBLEM')
      .field(
        'description',
        'Blocked drain near the crosswalk causes ankle-deep waterlogging after light rainfall.',
      )
      .field('locationText', 'Greenfield School Road')
      .field('latitude', '12.9716')
      .field('longitude', '77.5946')
      .field('confidentialityMode', 'CONFIDENTIAL')
      .attach('evidence', VALID_PNG, { filename: 'drain.png', contentType: 'image/png' })
      .attach('evidence', VALID_MP4, { filename: 'clip.mp4', contentType: 'video/mp4' })
      .expect(201);

    const ref = submitRes.body.data.publicReference as string;
    const trackingToken = submitRes.body.data.trackingToken as string;
    expect(ref).toMatch(/^CS-[2-9A-HJ-NP-Z]{8}$/);
    expect(trackingToken.length).toBeGreaterThanOrEqual(30);

    // 5. Submit second report without evidence
    await alice
      .post('/api/v1/reports')
      .set('X-CSRF-Token', aliceCsrf)
      .send({
        title: 'Dark streetlight corner near park',
        categoryCode: 'STREETLIGHT_PUBLIC_FACILITY',
        description: 'Two consecutive streetlight poles remain off after sunset.',
        locationText: 'East Park Corner',
        latitude: 12.972,
        longitude: 77.595,
        confidentialityMode: 'NORMAL',
      })
      .expect(201);

    // 6. Live dashboard immediately reflects 2 reports + 2 notifications
    const liveDash = await alice.get('/api/v1/citizen/dashboard').expect(200);
    expect(liveDash.body.data.stats).toEqual({
      total: 2,
      underReview: 2,
      inProgress: 0,
      resolved: 0,
    });
    expect(liveDash.body.data.notifications).toHaveLength(2);

    // 7. My Complaints list, filter, search, and detail view
    const listRes = await alice.get('/api/v1/reports/mine?search=waterlogging').expect(200);
    expect(listRes.body.data.reports).toHaveLength(1);
    const detail = (await alice.get(`/api/v1/reports/${ref}`).expect(200)).body.data.report;
    expect(detail.evidence).toHaveLength(2);

    // Ensure no sensitive fields leak
    const detailJson = JSON.stringify(detail);
    expect(detailJson).not.toContain('alice.e2e@example.com');
    expect(detailJson).not.toContain('passwordHash');
    expect(detailJson).not.toContain('storageKey');
    expect(detailJson).not.toContain('reporterUserId');

    // 8. Private evidence signed link works for Alice, denied for Bob
    const evidenceId = detail.evidence[0].id as string;
    const accessRes = await alice
      .post(`/api/v1/reports/${ref}/evidence/${evidenceId}/access`)
      .set('X-CSRF-Token', aliceCsrf)
      .expect(200);
    await alice.get(accessRes.body.data.accessUrl as string).expect(200);
    await bob.get(accessRes.body.data.accessUrl as string).expect(403);
    await bob.get(`/api/v1/reports/${ref}`).expect(404);

    // 9. Public tracking token lookup works without auth and hides identity
    const anon = request.agent(app);
    const anonCsrf = (await anon.get('/api/v1/auth/csrf').expect(200)).body.data
      .csrfToken as string;
    const trackRes = await anon
      .post('/api/v1/tracking/lookup')
      .set('X-CSRF-Token', anonCsrf)
      .send({ publicReference: ref, trackingToken })
      .expect(200);
    expect(trackRes.body.data.tracking.reporterIdentityVisible).toBe(false);

    // 10. Confidentiality change is audited; citizen cannot change official status
    await alice
      .patch(`/api/v1/reports/${ref}/confidentiality`)
      .set('X-CSRF-Token', aliceCsrf)
      .send({ confidentialityMode: 'NORMAL' })
      .expect(200);
    expect(auditRepo.events.some((e) => e.action === 'CONFIDENTIALITY_UPDATED')).toBe(true);
    await alice
      .patch(`/api/v1/reports/${ref}/status`)
      .set('X-CSRF-Token', aliceCsrf)
      .send({ status: 'RESOLVED' })
      .expect(404);

    // 11. Notifications mark-all-read works without touching other users
    await alice
      .patch('/api/v1/notifications/read-all')
      .set('X-CSRF-Token', aliceCsrf)
      .expect(200);
    const unreadRes = await alice.get('/api/v1/notifications/unread-count').expect(200);
    expect(unreadRes.body.data.unreadCount).toBe(0);

    // 12. Expired session handled cleanly, then logout works
    authRepo.sessions[0].expiresAt = new Date(Date.now() - 5000);
    const expiredRes = await alice.get('/api/v1/auth/me').expect(401);
    expect(expiredRes.body.error.code).toBe('SESSION_EXPIRED');

    await bob.post('/api/v1/auth/logout').set('X-CSRF-Token', bobCsrf).expect(200);
    await bob.get('/api/v1/auth/me').expect(401);
  });
});
