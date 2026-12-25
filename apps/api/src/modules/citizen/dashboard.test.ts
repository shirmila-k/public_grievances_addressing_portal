import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import type { EmailService } from '../../lib/email.js';
import { AuthService } from '../auth/auth.service.js';
import { InMemoryAuthRepository } from '../auth/in-memory-auth.repository.js';
import { InMemoryNotificationsRepository } from '../notifications/notifications.repository.js';
import { InMemoryReportsRepository } from '../reports/in-memory-reports.repository.js';
import { LiveCitizenDashboardRepository } from './dashboard.repository.js';
import { CitizenDashboardService } from './dashboard.service.js';

describe('CivicSignal Citizen Dashboard & Profile API (Live Repository)', () => {
  let authRepo: InMemoryAuthRepository;
  let reportsRepo: InMemoryReportsRepository;
  let notificationsRepo: InMemoryNotificationsRepository;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    authRepo = new InMemoryAuthRepository();
    reportsRepo = new InMemoryReportsRepository();
    notificationsRepo = new InMemoryNotificationsRepository();

    const mockEmailService: EmailService = {
      async sendPasswordResetEmail() {
        // no-op for dashboard tests
      },
    };
    const authService = new AuthService(authRepo, mockEmailService);
    const dashboardService = new CitizenDashboardService(
      new LiveCitizenDashboardRepository(reportsRepo, notificationsRepo),
    );
    app = createApp({ authService, dashboardService });
  });

  async function registerAndLoginCitizen(
    email: string,
    fullName: string,
    mobile = '+91 98765 43210',
  ) {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/v1/auth/csrf').expect(200);
    const csrfToken = csrfRes.body.data.csrfToken as string;

    const res = await agent
      .post('/api/v1/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send({
        fullName,
        email,
        mobileNumber: mobile,
        password: 'StrongPassword!1',
        confirmPassword: 'StrongPassword!1',
        acceptPrivacyPolicy: true,
      })
      .expect(201);

    return {
      agent,
      csrfToken,
      userId: res.body.data.user.id as string,
    };
  }

  it('rejects unauthenticated access to citizen dashboard', async () => {
    const res = await request(app).get('/api/v1/citizen/dashboard').expect(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('computes live stats strictly from persisted records per citizen account', async () => {
    const asha = await registerAndLoginCitizen('asha.demo@example.com', 'Asha Verma');
    const rohan = await registerAndLoginCitizen('rohan.demo@example.com', 'Rohan Nair');

    // Seed real repository records for Asha (3 reports: 1 underReview, 1 inProgress, 1 resolved)
    const r1 = await reportsRepo.createReport({
      publicReference: 'CS-ASHA0001',
      reporterUserId: asha.userId,
      categoryCode: 'WASTE_SANITATION',
      title: 'Overflowing waste near park',
      description: 'Shared bin overflowing for two days near the main park gate.',
      locationText: 'North Park Avenue',
      latitude: 12.9716,
      longitude: 77.5946,
      confidentialityMode: 'NORMAL',
      evidence: [],
    });
    const r2 = await reportsRepo.createReport({
      publicReference: 'CS-ASHA0002',
      reporterUserId: asha.userId,
      categoryCode: 'ROAD_INFRASTRUCTURE',
      title: 'Deep pothole near bus stop',
      description: 'Road depression collecting rainwater near the pedestrian crossing.',
      locationText: 'Maple Crossing',
      latitude: 12.9716,
      longitude: 77.5946,
      confidentialityMode: 'CONFIDENTIAL',
      evidence: [],
    });
    const r3 = await reportsRepo.createReport({
      publicReference: 'CS-ASHA0003',
      reporterUserId: asha.userId,
      categoryCode: 'WATER_LEAKAGE',
      title: 'Leaking public tap valve',
      description: 'Steady trickle from the public water standpost.',
      locationText: 'Lakeview Ward 2',
      latitude: 12.9716,
      longitude: 77.5946,
      confidentialityMode: 'NORMAL',
      evidence: [],
    });
    r1.status = 'UNDER_REVIEW';
    r2.status = 'IN_PROGRESS';
    r3.status = 'RESOLVED';

    await notificationsRepo.create({
      recipientUserId: asha.userId,
      reportReference: 'CS-ASHA0002',
      eventType: 'STATUS_CHANGED',
      title: 'Status updated',
      message: 'Your report CS-ASHA0002 is now in progress.',
    });

    // Rohan has 0 reports initially (empty state)
    const rohanRes = await rohan.agent.get('/api/v1/citizen/dashboard').expect(200);
    expect(rohanRes.body.data.meta.dataSource).toBe('DATABASE');
    expect(rohanRes.body.data.stats).toEqual({
      total: 0,
      underReview: 0,
      inProgress: 0,
      resolved: 0,
    });
    expect(rohanRes.body.data.recentComplaints).toEqual([]);
    expect(rohanRes.body.data.notifications).toEqual([]);

    // Query parameter spoofing must be ignored
    const spoofRes = await rohan.agent
      .get(`/api/v1/citizen/dashboard?userId=${asha.userId}&email=asha.demo@example.com`)
      .expect(200);
    expect(spoofRes.body.data.stats.total).toBe(0);

    // Asha sees strictly her own live stats and notifications
    const ashaRes = await asha.agent.get('/api/v1/citizen/dashboard').expect(200);
    expect(ashaRes.body.data.meta.dataSource).toBe('DATABASE');
    expect(ashaRes.body.data.stats).toEqual({
      total: 3,
      underReview: 1,
      inProgress: 1,
      resolved: 1,
    });
    expect(ashaRes.body.data.recentComplaints).toHaveLength(3);
    expect(ashaRes.body.data.notifications).toHaveLength(1);
  });

  it('updates authenticated citizen profile securely via PATCH /auth/me', async () => {
    const citizen = await registerAndLoginCitizen('asha.demo@example.com', 'Asha Verma');

    await citizen.agent
      .patch('/api/v1/auth/me')
      .send({ fullName: 'Asha K. Verma', mobileNumber: '+91 90000 11111' })
      .expect(403);

    await citizen.agent
      .patch('/api/v1/auth/me')
      .set('X-CSRF-Token', citizen.csrfToken)
      .send({ fullName: 'A', mobileNumber: '12' })
      .expect(400);

    const updateRes = await citizen.agent
      .patch('/api/v1/auth/me')
      .set('X-CSRF-Token', citizen.csrfToken)
      .send({
        fullName: 'Asha K. Verma',
        mobileNumber: '+91 90000 11111',
        email: 'hacker@example.com',
      })
      .expect(200);

    expect(updateRes.body.data.user.displayName).toBe('Asha K. Verma');
    expect(updateRes.body.data.user.phone).toBe('+91 90000 11111');
    expect(updateRes.body.data.user.email).toBe('asha.demo@example.com');
    expect(updateRes.body.data.user.passwordHash).toBeUndefined();
  });
});
