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
import { InMemoryReportsRepository } from './in-memory-reports.repository.js';
import { ReportsService } from './reports.service.js';

describe('CivicSignal Phase 6 — My Complaints (List, Filter, Search, Pagination, Details)', () => {
  let tempStorageDir: string;
  let reportsRepo: InMemoryReportsRepository;
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'civicsignal-p6-'));
    const authRepo = new InMemoryAuthRepository();
    const mockEmail: EmailService = { async sendPasswordResetEmail() {} };
    const authService = new AuthService(authRepo, mockEmail);

    reportsRepo = new InMemoryReportsRepository();
    const storage = new LocalPrivateStorage(tempStorageDir);
    const reportsService = new ReportsService(reportsRepo, storage);

    app = createApp({ authService, reportsService });
  });

  afterEach(async () => {
    await fs.rm(tempStorageDir, { recursive: true, force: true });
  });

  async function registerCitizen(email: string, fullName: string) {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/v1/auth/csrf').expect(200);
    const csrfToken = csrfRes.body.data.csrfToken as string;

    await agent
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

    return { agent, csrfToken };
  }

  async function submitSample(
    citizen: { agent: ReturnType<typeof request.agent>; csrfToken: string },
    title: string,
    categoryCode: string,
  ) {
    const res = await citizen.agent
      .post('/api/v1/reports')
      .set('X-CSRF-Token', citizen.csrfToken)
      .send({
        title,
        categoryCode,
        description:
          'Observed public issue affecting pedestrians and requiring review.',
        locationText: 'Central Park Avenue',
        latitude: 12.9716,
        longitude: 77.5946,
        confidentialityMode: 'NORMAL',
      })
      .expect(201);
    return res.body.data.publicReference as string;
  }

  it('supports pagination, status filtering, search (ID/title/category), and owner-only isolation', async () => {
    const alice = await registerCitizen('alice.demo@example.com', 'Alice Demo');
    const bob = await registerCitizen('bob.demo@example.com', 'Bob Demo');

    const ref1 = await submitSample(alice, 'Broken streetlight near gate', 'STREETLIGHT_PUBLIC_FACILITY');
    const ref2 = await submitSample(alice, 'Pothole near bus lane', 'ROAD_INFRASTRUCTURE');
    const ref3 = await submitSample(alice, 'Overflowing waste corner', 'WASTE_SANITATION');
    const ref4 = await submitSample(alice, 'Blocked drain after rain', 'DRAINAGE_PROBLEM');
    await submitSample(bob, 'Bob private complaint item', 'WATER_LEAKAGE');

    // Simulate Developer B status transitions & response on Alice's reports
    reportsRepo.reports.find((r) => r.publicReference === ref1)!.status = 'RESOLVED';
    reportsRepo.reports.find((r) => r.publicReference === ref2)!.status = 'IN_PROGRESS';
    reportsRepo.reports.find((r) => r.publicReference === ref3)!.status = 'NEEDS_INFORMATION';
    const r4 = reportsRepo.reports.find((r) => r.publicReference === ref4)!;
    r4.status = 'UNDER_REVIEW';
    r4.events!.push({
      id: 'evt-dept-1',
      reportId: r4.id,
      actorUserId: 'staff-1',
      eventType: 'DEPARTMENT_RESPONSE',
      fromStatus: 'SUBMITTED',
      toStatus: 'UNDER_REVIEW',
      note: 'Field team scheduled to inspect the drain grate.',
      createdAt: new Date(Date.now() + 5000),
    });

    // Pagination: Alice has 4 complaints (Bob's must NOT appear)
    const page1 = await alice.agent
      .get('/api/v1/reports/mine?page=1&pageSize=2')
      .expect(200);
    expect(page1.body.data.reports).toHaveLength(2);
    expect(page1.body.data.pagination).toEqual({
      page: 1,
      pageSize: 2,
      total: 4,
      totalPages: 2,
    });

    const page2 = await alice.agent
      .get('/api/v1/reports/mine?page=2&pageSize=2')
      .expect(200);
    expect(page2.body.data.reports).toHaveLength(2);

    // Filter by status
    const resolvedOnly = await alice.agent
      .get('/api/v1/reports/mine?status=RESOLVED')
      .expect(200);
    expect(resolvedOnly.body.data.reports).toHaveLength(1);
    expect(resolvedOnly.body.data.reports[0].publicReference).toBe(ref1);

    const needsInfoOnly = await alice.agent
      .get('/api/v1/reports/mine?status=NEEDS_INFORMATION')
      .expect(200);
    expect(needsInfoOnly.body.data.reports).toHaveLength(1);
    expect(needsInfoOnly.body.data.reports[0].publicReference).toBe(ref3);

    // Search by Complaint ID
    const byId = await alice.agent
      .get(`/api/v1/reports/mine?search=${encodeURIComponent(ref2)}`)
      .expect(200);
    expect(byId.body.data.reports).toHaveLength(1);
    expect(byId.body.data.reports[0].publicReference).toBe(ref2);

    // Search by title keyword
    const byTitle = await alice.agent
      .get('/api/v1/reports/mine?search=streetlight')
      .expect(200);
    expect(byTitle.body.data.reports).toHaveLength(1);
    expect(byTitle.body.data.reports[0].publicReference).toBe(ref1);

    // Search by human category name
    const byCategory = await alice.agent
      .get('/api/v1/reports/mine?search=drainage')
      .expect(200);
    expect(byCategory.body.data.reports).toHaveLength(1);
    expect(byCategory.body.data.reports[0].publicReference).toBe(ref4);

    // Bob only sees his own 1 complaint
    const bobList = await bob.agent.get('/api/v1/reports/mine').expect(200);
    expect(bobList.body.data.pagination.total).toBe(1);

    // Detail view includes chronological status history + safe department response (no staff actorUserId)
    const detailRes = await alice.agent.get(`/api/v1/reports/${ref4}`).expect(200);
    const detail = detailRes.body.data.report;
    expect(detail.statusHistory).toHaveLength(2);
    expect(detail.statusHistory[1].actorUserId).toBeUndefined();
    expect(detail.departmentResponse.message).toBe(
      'Field team scheduled to inspect the drain grate.',
    );

    // Citizens cannot directly modify official statuses
    await alice.agent
      .patch(`/api/v1/reports/${ref4}/status`)
      .set('X-CSRF-Token', alice.csrfToken)
      .send({ status: 'RESOLVED' })
      .expect(404);
  });
});
