import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import type { EmailService } from '../../lib/email.js';
import { MAX_IMAGE_SIZE_BYTES } from '../../lib/file-validation.js';
import { LocalPrivateStorage } from '../../lib/storage.js';
import { AuthService } from '../auth/auth.service.js';
import { InMemoryAuthRepository } from '../auth/in-memory-auth.repository.js';
import { InMemoryReportsRepository } from './in-memory-reports.repository.js';
import { ReportsService } from './reports.service.js';

// Minimal valid magic-byte buffers for tests
const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46,
  0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01,
]);
const VALID_MP4 = Buffer.concat([
  Buffer.from([0x00, 0x00, 0x00, 0x18]),
  Buffer.from('ftypisom', 'ascii'),
  Buffer.alloc(16, 0),
]);
const FAKE_JPG_TEXT = Buffer.from('This is actually an HTML/script payload <script>alert(1)</script>');

describe('CivicSignal Phase 4 — Citizen Issue Reporting & Evidence API', () => {
  let tempStorageDir: string;
  let reportsRepo: InMemoryReportsRepository;
  let app: ReturnType<typeof createApp>;

  beforeEach(async () => {
    tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'civicsignal-test-'));
    const authRepo = new InMemoryAuthRepository();
    const mockEmail: EmailService = { async sendPasswordResetEmail() {} };
    const authService = new AuthService(authRepo, mockEmail);

    reportsRepo = new InMemoryReportsRepository();
    const privateStorage = new LocalPrivateStorage(tempStorageDir);
    const reportsService = new ReportsService(reportsRepo, privateStorage);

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

  const basePayload = {
    title: 'Overflowing waste near North Park entrance',
    categoryCode: 'WASTE_SANITATION',
    description:
      'Garbage has been piling up beside the shared park bin for two days, blocking part of the walkway.',
    locationText: 'North Park Avenue, Ward 4',
    latitude: 12.9716,
    longitude: 77.5946,
    confidentialityMode: 'CONFIDENTIAL',
    socialMediaUrl: 'https://example.com/public-post-123',
    additionalNotes: 'Most noticeable during morning hours.',
  };

  it('rejects unauthorized submission without a session cookie', async () => {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/v1/auth/csrf').expect(200);
    const csrfToken = csrfRes.body.data.csrfToken as string;

    await agent
      .post('/api/v1/reports')
      .set('X-CSRF-Token', csrfToken)
      .send(basePayload)
      .expect(401);
  });

  it('submits a valid report without evidence and returns a random CS reference', async () => {
    const citizen = await registerCitizen('asha.demo@example.com', 'Asha Verma');

    const res = await citizen.agent
      .post('/api/v1/reports')
      .set('X-CSRF-Token', citizen.csrfToken)
      .send(basePayload)
      .expect(201);

    expect(res.body.data.publicReference).toMatch(/^CS-[2-9A-HJ-NP-Z]{8}$/);
    expect(res.body.data.status).toBe('SUBMITTED');
    expect(res.body.data.confidentialityMode).toBe('CONFIDENTIAL');
    expect(res.body.data.evidenceCount).toBe(0);
    expect(reportsRepo.links).toHaveLength(1);
  });

  it('submits a report with valid image evidence and protects access via short-lived signed links', async () => {
    const owner = await registerCitizen('asha.demo@example.com', 'Asha Verma');
    const other = await registerCitizen('rohan.demo@example.com', 'Rohan Nair');

    const submitRes = await owner.agent
      .post('/api/v1/reports')
      .set('X-CSRF-Token', owner.csrfToken)
      .field('title', basePayload.title)
      .field('categoryCode', 'ROAD_INFRASTRUCTURE')
      .field('description', basePayload.description)
      .field('locationText', basePayload.locationText)
      .field('latitude', String(basePayload.latitude))
      .field('longitude', String(basePayload.longitude))
      .field('confidentialityMode', 'NORMAL')
      .attach('evidence', VALID_PNG, { filename: 'road-damage.png', contentType: 'image/png' })
      .attach('evidence', VALID_JPEG, { filename: 'sidewalk.jpg', contentType: 'image/jpeg' })
      .expect(201);

    expect(submitRes.body.data.evidenceCount).toBe(2);
    const ref = submitRes.body.data.publicReference as string;
    const savedEvidence = reportsRepo.evidence[0];

    // Evidence must NOT be stored under its original filename
    expect(savedEvidence.storageKey).not.toContain('road-damage');

    // Direct access without signed token must be rejected
    await owner.agent
      .get(`/api/v1/evidence/access/${savedEvidence.id}`)
      .expect(403);

    // Another citizen CANNOT request an access link to owner's evidence
    await other.agent
      .post(`/api/v1/reports/${ref}/evidence/${savedEvidence.id}/access`)
      .set('X-CSRF-Token', other.csrfToken)
      .expect(404);

    // Owner gets a short-lived signed link and downloads file with safe headers
    const linkRes = await owner.agent
      .post(`/api/v1/reports/${ref}/evidence/${savedEvidence.id}/access`)
      .set('X-CSRF-Token', owner.csrfToken)
      .expect(200);

    const signedUrl = linkRes.body.data.accessUrl as string;
    const fileRes = await owner.agent.get(signedUrl).expect(200);
    expect(fileRes.headers['x-content-type-options']).toBe('nosniff');
    expect(fileRes.headers['cache-control']).toContain('private');
    expect(fileRes.headers['content-type']).toContain('image/png');

    // Another citizen CANNOT reuse the owner's signed link
    await other.agent.get(signedUrl).expect(403);
  });

  it('submits a report with valid video evidence (MP4 magic bytes)', async () => {
    const citizen = await registerCitizen('asha.demo@example.com', 'Asha Verma');

    const res = await citizen.agent
      .post('/api/v1/reports')
      .set('X-CSRF-Token', citizen.csrfToken)
      .field('title', 'Water leakage from main pipeline valve')
      .field('categoryCode', 'WATER_LEAKAGE')
      .field('description', basePayload.description)
      .field('locationText', basePayload.locationText)
      .field('latitude', String(basePayload.latitude))
      .field('longitude', String(basePayload.longitude))
      .field('confidentialityMode', 'NORMAL')
      .attach('evidence', VALID_MP4, { filename: 'leak.mp4', contentType: 'video/mp4' })
      .expect(201);

    expect(res.body.data.evidenceCount).toBe(1);
    expect(reportsRepo.evidence[0].mimeType).toBe('video/mp4');
  });

  it('rejects missing required fields and missing location', async () => {
    const citizen = await registerCitizen('asha.demo@example.com', 'Asha Verma');

    // Missing required fields
    const missingFieldsRes = await citizen.agent
      .post('/api/v1/reports')
      .set('X-CSRF-Token', citizen.csrfToken)
      .send({ title: 'Hi', categoryCode: 'INVALID_CATEGORY', description: 'Too short' })
      .expect(400);
    expect(missingFieldsRes.body.error.code).toBe('VALIDATION_ERROR');

    // Missing location coordinates
    const missingLocationRes = await citizen.agent
      .post('/api/v1/reports')
      .set('X-CSRF-Token', citizen.csrfToken)
      .send({
        title: basePayload.title,
        categoryCode: 'DRAINAGE_PROBLEM',
        description: basePayload.description,
        locationText: '',
        confidentialityMode: 'NORMAL',
      })
      .expect(400);
    expect(missingLocationRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects spoofed/invalid file formats even when extension claims .jpg', async () => {
    const citizen = await registerCitizen('asha.demo@example.com', 'Asha Verma');

    const res = await citizen.agent
      .post('/api/v1/reports')
      .set('X-CSRF-Token', citizen.csrfToken)
      .field('title', basePayload.title)
      .field('categoryCode', 'PUBLIC_SANITATION')
      .field('description', basePayload.description)
      .field('locationText', basePayload.locationText)
      .field('latitude', String(basePayload.latitude))
      .field('longitude', String(basePayload.longitude))
      .field('confidentialityMode', 'NORMAL')
      .attach('evidence', FAKE_JPG_TEXT, {
        filename: 'innocent-photo.jpg',
        contentType: 'image/jpeg',
      })
      .expect(400);

    expect(res.body.error.code).toBe('INVALID_FILE_TYPE');
    expect(reportsRepo.reports).toHaveLength(0);
    expect(reportsRepo.evidence).toHaveLength(0);
  });

  it('rejects oversized image files exceeding 5 MB', async () => {
    const citizen = await registerCitizen('asha.demo@example.com', 'Asha Verma');

    const oversizedImage = Buffer.concat([
      VALID_JPEG,
      Buffer.alloc(MAX_IMAGE_SIZE_BYTES + 1024, 0),
    ]);

    const res = await citizen.agent
      .post('/api/v1/reports')
      .set('X-CSRF-Token', citizen.csrfToken)
      .field('title', basePayload.title)
      .field('categoryCode', 'ELECTRICITY_INFRASTRUCTURE')
      .field('description', basePayload.description)
      .field('locationText', basePayload.locationText)
      .field('latitude', String(basePayload.latitude))
      .field('longitude', String(basePayload.longitude))
      .field('confidentialityMode', 'NORMAL')
      .attach('evidence', oversizedImage, {
        filename: 'huge-photo.jpg',
        contentType: 'image/jpeg',
      })
      .expect(413);

    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
    expect(reportsRepo.reports).toHaveLength(0);
  });
});
