import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import type { EmailService } from '../../lib/email.js';
import { AuthService } from '../auth/auth.service.js';
import { InMemoryAuthRepository } from '../auth/in-memory-auth.repository.js';
import { SyntheticDemoDashboardRepository } from './dashboard.repository.js';
import { CitizenDashboardService } from './dashboard.service.js';

describe('CivicSignal Citizen Dashboard & Profile API', () => {
  let repo: InMemoryAuthRepository;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    repo = new InMemoryAuthRepository();
    const mockEmailService: EmailService = {
      async sendPasswordResetEmail() {
        // no-op for dashboard tests
      },
    };
    const authService = new AuthService(repo, mockEmailService);
    const dashboardService = new CitizenDashboardService(
      new SyntheticDemoDashboardRepository(),
    );
    app = createApp({ authService, dashboardService });
  });

  async function registerAndLoginCitizen(email: string, fullName: string, mobile = '+91 98765 43210') {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/v1/auth/csrf').expect(200);
    const csrfToken = csrfRes.body.data.csrfToken as string;

    await agent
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

    return { agent, csrfToken };
  }

  it('rejects unauthenticated access to citizen dashboard', async () => {
    const res = await request(app).get('/api/v1/citizen/dashboard').expect(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('isolates dashboard complaints and stats strictly per synthetic citizen account', async () => {
    // Account 1: Asha (4 synthetic complaints)
    const asha = await registerAndLoginCitizen('asha.demo@example.com', 'Asha Verma');
    const ashaRes = await asha.agent.get('/api/v1/citizen/dashboard').expect(200);

    expect(ashaRes.body.data.meta.dataSource).toBe('SYNTHETIC_DEMO');
    expect(ashaRes.body.data.stats).toEqual({
      total: 4,
      underReview: 1,
      inProgress: 2,
      resolved: 1,
    });
    expect(ashaRes.body.data.recentComplaints).toHaveLength(4);
    expect(ashaRes.body.data.notifications).toHaveLength(3);

    // Account 2: Rohan (2 different synthetic complaints)
    const rohan = await registerAndLoginCitizen('rohan.demo@example.com', 'Rohan Nair');
    const rohanRes = await rohan.agent.get('/api/v1/citizen/dashboard').expect(200);

    expect(rohanRes.body.data.stats).toEqual({
      total: 2,
      underReview: 1,
      inProgress: 0,
      resolved: 1,
    });
    const rohanRefs = rohanRes.body.data.recentComplaints.map(
      (c: { publicReference: string }) => c.publicReference,
    );
    expect(rohanRefs).toContain('CS-2P5N7J4C');
    expect(rohanRefs).not.toContain('CS-7K4P9Q2M');

    // Attempted IDOR / query spoofing must be ignored
    const spoofRes = await rohan.agent
      .get('/api/v1/citizen/dashboard?email=asha.demo@example.com&userId=other-id')
      .expect(200);
    expect(spoofRes.body.data.stats.total).toBe(2);

    // Account 3: Newly registered citizen with zero complaints (empty state)
    const fresh = await registerAndLoginCitizen('new.citizen@example.com', 'Meera Rao');
    const freshRes = await fresh.agent.get('/api/v1/citizen/dashboard').expect(200);
    expect(freshRes.body.data.stats).toEqual({
      total: 0,
      underReview: 0,
      inProgress: 0,
      resolved: 0,
    });
    expect(freshRes.body.data.recentComplaints).toEqual([]);
    expect(freshRes.body.data.notifications).toEqual([]);
  });

  it('updates authenticated citizen profile securely via PATCH /auth/me', async () => {
    const citizen = await registerAndLoginCitizen('asha.demo@example.com', 'Asha Verma');

    // Rejects without CSRF token
    await citizen.agent
      .patch('/api/v1/auth/me')
      .send({ fullName: 'Asha K. Verma', mobileNumber: '+91 90000 11111' })
      .expect(403);

    // Rejects invalid fields
    await citizen.agent
      .patch('/api/v1/auth/me')
      .set('X-CSRF-Token', citizen.csrfToken)
      .send({ fullName: 'A', mobileNumber: '12' })
      .expect(400);

    // Updates name & phone, ignores attempted email change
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

    // Confirms persistence via GET /auth/me
    const meRes = await citizen.agent.get('/api/v1/auth/me').expect(200);
    expect(meRes.body.data.user.displayName).toBe('Asha K. Verma');
  });
});
