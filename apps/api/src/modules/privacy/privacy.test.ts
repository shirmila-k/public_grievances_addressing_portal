import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import type { EmailService } from '../../lib/email.js';
import { redactSensitiveData } from '../../lib/logger.js';
import { LocalPrivateStorage, createSignedEvidenceToken } from '../../lib/storage.js';
import { AuthService } from '../auth/auth.service.js';
import { InMemoryAuthRepository } from '../auth/in-memory-auth.repository.js';
import { InMemoryReportsRepository } from '../reports/in-memory-reports.repository.js';
import { toOperationalSafeReportDTO } from '../reports/reports.serializers.js';
import { ReportsService } from '../reports/reports.service.js';
import { InMemoryAuditRepository } from './audit.repository.js';
import { assertAuthorizedIdentityAccess } from './privacy.service.js';

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

describe('CivicSignal Phase 5 — Privacy, Separation & Authorization Security', () => {
  let tempStorageDir: string;
  let auditRepo: InMemoryAuditRepository;
  let reportsRepo: InMemoryReportsRepository;
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'civicsignal-p5-'));
    const authRepo = new InMemoryAuthRepository();
    const mockEmail: EmailService = { async sendPasswordResetEmail() {} };
    const authService = new AuthService(authRepo, mockEmail);

    auditRepo = new InMemoryAuditRepository();
    reportsRepo = new InMemoryReportsRepository();
    const storage = new LocalPrivateStorage(tempStorageDir);
    const reportsService = new ReportsService(reportsRepo, storage, auditRepo);

    app = createApp({ authService, reportsService });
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

  it('prevents Citizen B from viewing, modifying, or auditing Citizen A reports', async () => {
    const alice = await registerCitizen('alice.demo@example.com', 'Alice Demo');
    const bob = await registerCitizen('bob.demo@example.com', 'Bob Demo');

    // Alice submits a confidential report with private PNG evidence
    const submitRes = await alice.agent
      .post('/api/v1/reports')
      .set('X-CSRF-Token', alice.csrfToken)
      .field('title', 'Unsafe exposed drain cover near school lane')
      .field('categoryCode', 'DRAINAGE_PROBLEM')
      .field(
        'description',
        'A metal drain grate is cracked near the footpath and needs prompt review.',
      )
      .field('locationText', 'Greenfield Lane (area level)')
      .field('latitude', '12.9716')
      .field('longitude', '77.5946')
      .field('confidentialityMode', 'CONFIDENTIAL')
      .attach('evidence', VALID_PNG, { filename: 'drain.png', contentType: 'image/png' })
      .expect(201);

    const ref = submitRes.body.data.publicReference as string;
    const savedEvidence = reportsRepo.evidence[0];

    // Alice's safe DTO omits internal IDs, reporterUserId, email, phone, and storageKey
    const aliceGet = await alice.agent.get(`/api/v1/reports/${ref}`).expect(200);
    const reportDto = aliceGet.body.data.report;
    expect(reportDto.publicReference).toBe(ref);
    expect(reportDto.reporterUserId).toBeUndefined();
    expect(reportDto.id).toBeUndefined();
    expect(reportDto.email).toBeUndefined();
    expect(reportDto.phone).toBeUndefined();
    expect(reportDto.evidence[0].storageKey).toBeUndefined();

    // Non-owner operational serializer hides identity explicitly
    const operationalDto = toOperationalSafeReportDTO(reportsRepo.reports[0]);
    expect(operationalDto.reporter.identityVisible).toBe(false);
    expect((operationalDto as unknown as Record<string, unknown>).reporterUserId).toBeUndefined();

    // Bob CANNOT view Alice's report (generic 404 — does not confirm existence)
    await bob.agent.get(`/api/v1/reports/${ref}`).expect(404);

    // Bob CANNOT change Alice's confidentiality preference
    await bob.agent
      .patch(`/api/v1/reports/${ref}/confidentiality`)
      .set('X-CSRF-Token', bob.csrfToken)
      .send({ confidentialityMode: 'NORMAL' })
      .expect(404);

    // Bob CANNOT view Alice's privacy audit summary
    await bob.agent.get(`/api/v1/reports/${ref}/privacy`).expect(404);

    // Expired signed evidence link is rejected (403)
    const expiredToken = createSignedEvidenceToken(savedEvidence.id, alice.userId, -60);
    await alice.agent
      .get(
        `/api/v1/evidence/access/${savedEvidence.id}?expires=${expiredToken.expires}&sig=${encodeURIComponent(expiredToken.signature)}`,
      )
      .expect(403);

    // Tampered signature is rejected (403)
    const validToken = createSignedEvidenceToken(savedEvidence.id, alice.userId, 300);
    await alice.agent
      .get(
        `/api/v1/evidence/access/${savedEvidence.id}?expires=${validToken.expires}&sig=tampered-signature`,
      )
      .expect(403);

    // Alice CAN update her own confidentiality preference and see the audit event
    await alice.agent
      .patch(`/api/v1/reports/${ref}/confidentiality`)
      .set('X-CSRF-Token', alice.csrfToken)
      .send({ confidentialityMode: 'NORMAL' })
      .expect(200);

    const privacyRes = await alice.agent.get(`/api/v1/reports/${ref}/privacy`).expect(200);
    expect(privacyRes.body.data.confidentialityMode).toBe('NORMAL');
    expect(
      privacyRes.body.data.identityAccessEvents.some(
        (e: { action: string }) => e.action === 'CONFIDENTIALITY_UPDATED',
      ),
    ).toBe(true);
  });

  it('enforces strict role-based sensitive identity access and writes append-only audit logs', async () => {
    const reportId = '00000000-0000-0000-0000-000000000001';

    // Standard reviewer is DENIED and denial is audited
    await expect(
      assertAuthorizedIdentityAccess({
        actor: { userId: 'reviewer-1', roles: ['REVIEWER'] },
        reportId,
        reason: 'Attempting to view identity for review',
        auditRepo,
      }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'IDENTITY_ACCESS_FORBIDDEN' });

    expect(auditRepo.events[0].action).toBe('REPORTER_IDENTITY_ACCESS_DENIED');

    // Authorized privacy officer WITHOUT a proper reason is rejected
    await expect(
      assertAuthorizedIdentityAccess({
        actor: { userId: 'privacy-1', roles: ['PRIVACY_OFFICER'] },
        reportId,
        reason: 'short',
        auditRepo,
      }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'REASON_REQUIRED' });

    // Authorized privacy officer WITH a documented reason succeeds and is audited
    await assertAuthorizedIdentityAccess({
      actor: { userId: 'privacy-1', roles: ['PRIVACY_OFFICER'] },
      reportId,
      reason: 'Required follow-up requested by the reporter for safety clarification.',
      auditRepo,
    });

    expect(auditRepo.events[1].action).toBe('REPORTER_IDENTITY_VIEWED');
  });

  it('redacts sensitive credentials, emails, and phone numbers from logs', () => {
    const redacted = redactSensitiveData({
      event: 'Login attempt for asha.demo@example.com from +91 98765 43210',
      email: 'asha.demo@example.com',
      phone: '+91 98765 43210',
      password: 'SuperSecretPassword!1',
      sessionToken: 'raw-secret-token',
      safeField: 'CS-7K4P9Q2M',
    }) as Record<string, unknown>;

    expect(redacted.email).toBe('[REDACTED]');
    expect(redacted.phone).toBe('[REDACTED]');
    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.sessionToken).toBe('[REDACTED]');
    expect(redacted.safeField).toBe('CS-7K4P9Q2M');
    expect(String(redacted.event)).not.toContain('asha.demo@example.com');
    expect(String(redacted.event)).not.toContain('98765');
  });
});
