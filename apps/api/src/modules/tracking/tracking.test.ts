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
import { InMemoryTrackingRepository } from './tracking.repository.js';
import { TrackingService } from './tracking.service.js';

describe('CivicSignal Phase 7 — Complaint Tracking & Lifecycle API', () => {
  let tempStorageDir: string;
  let reportsRepo: InMemoryReportsRepository;
  let trackingRepo: InMemoryTrackingRepository;
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'civicsignal-p7-'));
    const authRepo = new InMemoryAuthRepository();
    const mockEmail: EmailService = { async sendPasswordResetEmail() {} };
    const authService = new AuthService(authRepo, mockEmail);

    reportsRepo = new InMemoryReportsRepository();
    trackingRepo = new InMemoryTrackingRepository((id) =>
      reportsRepo.reports.find((r) => r.id === id),
    );
    const trackingService = new TrackingService(reportsRepo, trackingRepo);
    const storage = new LocalPrivateStorage(tempStorageDir);
    const reportsService = new ReportsService(
      reportsRepo,
      storage,
      undefined,
      trackingService,
    );

    app = createApp({ authService, reportsService, trackingService });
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

  it('issues a one-time hashed tracking token, hides private notes & PII, and tracks full lifecycle', async () => {
    const alice = await registerCitizen('alice.demo@example.com', 'Alice Demo');
    const bob = await registerCitizen('bob.demo@example.com', 'Bob Demo');

    const submitRes = await alice.agent
      .post('/api/v1/reports')
      .set('X-CSRF-Token', alice.csrfToken)
      .send({
        title: 'Broken streetlight near West Park crossing',
        categoryCode: 'STREETLIGHT_PUBLIC_FACILITY',
        description:
          'Streetlight pole has remained dark during evening hours for three days.',
        locationText: 'West Park Crossing',
        latitude: 12.9716,
        longitude: 77.5946,
        confidentialityMode: 'CONFIDENTIAL',
      })
      .expect(201);

    const ref = submitRes.body.data.publicReference as string;
    const rawToken = submitRes.body.data.trackingToken as string;

    expect(rawToken).toBeDefined();
    expect(rawToken.length).toBeGreaterThanOrEqual(30);

    // Stored credential MUST contain only the SHA-256 hash, NEVER the raw token
    expect(trackingRepo.credentials).toHaveLength(1);
    expect(trackingRepo.credentials[0].tokenHash).not.toBe(rawToken);
    expect(trackingRepo.credentials[0].tokenHash).toHaveLength(64);

    // Simulate full lifecycle + an INTERNAL_NOTE that MUST be stripped
    const report = reportsRepo.reports[0];
    report.status = 'RESOLVED';
    report.events!.push(
      {
        id: 'e-internal',
        reportId: report.id,
        actorUserId: 'staff-secret',
        eventType: 'INTERNAL_NOTE',
        fromStatus: 'SUBMITTED',
        toStatus: 'UNDER_REVIEW',
        note: 'PRIVATE INTERNAL STAFF COMMENT DO NOT EXPOSE',
        createdAt: new Date(Date.now() + 1000),
      },
      {
        id: 'e-assigned',
        reportId: report.id,
        actorUserId: 'staff-1',
        eventType: 'ASSIGNED',
        fromStatus: 'UNDER_REVIEW',
        toStatus: 'ASSIGNED',
        note: 'Assigned to public lighting maintenance unit.',
        createdAt: new Date(Date.now() + 2000),
      },
      {
        id: 'e-response',
        reportId: report.id,
        actorUserId: 'staff-2',
        eventType: 'DEPARTMENT_RESPONSE',
        fromStatus: 'ASSIGNED',
        toStatus: 'IN_PROGRESS',
        note: 'Electrician dispatched to inspect wiring.',
        createdAt: new Date(Date.now() + 3000),
      },
      {
        id: 'e-resolved',
        reportId: report.id,
        actorUserId: 'staff-2',
        eventType: 'RESOLUTION_SUMMARY',
        fromStatus: 'IN_PROGRESS',
        toStatus: 'RESOLVED',
        note: 'Lamp fixture replaced and verified working.',
        createdAt: new Date(Date.now() + 4000),
      },
    );

    // Public token lookup works WITHOUT being logged in
    const publicAgent = request.agent(app);
    const pubCsrfRes = await publicAgent.get('/api/v1/auth/csrf').expect(200);
    const pubCsrf = pubCsrfRes.body.data.csrfToken as string;

    const lookupRes = await publicAgent
      .post('/api/v1/tracking/lookup')
      .set('X-CSRF-Token', pubCsrf)
      .send({ publicReference: ref, trackingToken: rawToken })
      .expect(200);

    const tracking = lookupRes.body.data.tracking;
    expect(tracking.publicReference).toBe(ref);
    expect(tracking.status).toBe('RESOLVED');
    expect(tracking.reporterIdentityVisible).toBe(false);
    expect(tracking.resolutionDescription).toBe('Lamp fixture replaced and verified working.');
    expect(tracking.latitude).toBeUndefined();
    expect(tracking.longitude).toBeUndefined();

    // Private INTERNAL_NOTE must NEVER appear anywhere in response
    const serialized = JSON.stringify(tracking);
    expect(serialized).not.toContain('PRIVATE INTERNAL STAFF COMMENT');
    expect(serialized).not.toContain('alice.demo@example.com');
    expect(serialized).not.toContain('staff-secret');

    // Wrong token returns generic 404
    await publicAgent
      .post('/api/v1/tracking/lookup')
      .set('X-CSRF-Token', pubCsrf)
      .send({ publicReference: ref, trackingToken: 'wrong-token-value-1234567890' })
      .expect(404);

    // Bob CANNOT track Alice's complaint via authenticated owner endpoint
    await bob.agent.get(`/api/v1/tracking/my/${ref}`).expect(404);

    // Regenerating token revokes the old token
    const regenRes = await alice.agent
      .post(`/api/v1/tracking/my/${ref}/token`)
      .set('X-CSRF-Token', alice.csrfToken)
      .expect(200);
    const newToken = regenRes.body.data.trackingToken as string;
    expect(newToken).not.toBe(rawToken);

    await publicAgent
      .post('/api/v1/tracking/lookup')
      .set('X-CSRF-Token', pubCsrf)
      .send({ publicReference: ref, trackingToken: rawToken })
      .expect(404);

    await publicAgent
      .post('/api/v1/tracking/lookup')
      .set('X-CSRF-Token', pubCsrf)
      .send({ publicReference: ref, trackingToken: newToken })
      .expect(200);
  });

  it('tracks alternate statuses (NEEDS_INFORMATION, REJECTED, REOPENED)', async () => {
    const alice = await registerCitizen('alice.demo@example.com', 'Alice Demo');
    const submitRes = await alice.agent
      .post('/api/v1/reports')
      .set('X-CSRF-Token', alice.csrfToken)
      .send({
        title: 'Drainage waterlogging near market corner',
        categoryCode: 'DRAINAGE_PROBLEM',
        description:
          'Standing water accumulates after light rainfall near the market entrance.',
        locationText: 'Market Corner Zone 2',
        latitude: 12.9716,
        longitude: 77.5946,
        confidentialityMode: 'NORMAL',
      })
      .expect(201);

    const ref = submitRes.body.data.publicReference as string;
    const report = reportsRepo.reports[0];

    for (const status of ['NEEDS_INFORMATION', 'REJECTED', 'REOPENED']) {
      report.status = status;
      const res = await alice.agent.get(`/api/v1/tracking/my/${ref}`).expect(200);
      expect(res.body.data.tracking.status).toBe(status);
    }
  });
});
