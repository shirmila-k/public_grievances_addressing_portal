import crypto from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import type { EmailService } from '../lib/email.js';
import { AnalyticsService } from './analytics/analytics.service.js';
import { InMemoryAnalyticsRepository } from './analytics/in-memory-analytics.repository.js';
import { AuditService } from './audit/audit.service.js';
import { InMemoryAuditRepository } from './audit/in-memory-audit.repository.js';
import { AuthService } from './auth/auth.service.js';
import { InMemoryAuthRepository } from './auth/in-memory-auth.repository.js';
import { CasesService } from './cases/cases.service.js';
import { InMemoryCasesRepository } from './cases/in-memory-cases.repository.js';
import { DepartmentsService } from './departments/departments.service.js';
import { InMemoryDepartmentsRepository } from './departments/in-memory-departments.repository.js';
import { InMemoryModerationRepository } from './moderation/in-memory-moderation.repository.js';
import { ModerationService } from './moderation/moderation.service.js';
import { InMemoryRoutingRepository } from './routing/in-memory-routing.repository.js';
import { RoutingService } from './routing/routing.service.js';

describe('CivicSignal Phase 4 — Routing, Moderation, Evidence Access & Audit Governance', () => {
  let authRepo: InMemoryAuthRepository;
  let auditRepo: InMemoryAuditRepository;
  let deptRepo: InMemoryDepartmentsRepository;
  let routingRepo: InMemoryRoutingRepository;
  let routingService: RoutingService;
  let casesRepo: InMemoryCasesRepository;
  let auditService: AuditService;
  let app: ReturnType<typeof createApp>;

  let deptRoadsId: string;
  let deptInactiveId: string;
  let catRoadsId: string;
  let catOtherId: string;
  let flaggedReportId: string;
  let evidenceId: string;

  const STAFF_PASSWORD = 'StaffPassword!1';

  beforeEach(async () => {
    authRepo = new InMemoryAuthRepository();
    auditRepo = new InMemoryAuditRepository();
    deptRepo = new InMemoryDepartmentsRepository(authRepo);
    routingRepo = new InMemoryRoutingRepository(deptRepo);
    casesRepo = new InMemoryCasesRepository(deptRepo, auditRepo, authRepo);
    const moderationRepo = new InMemoryModerationRepository(casesRepo, auditRepo);
    const analyticsRepo = new InMemoryAnalyticsRepository(casesRepo);

    const noopEmail: EmailService = { async sendPasswordResetEmail() {} };
    const authService = new AuthService(authRepo, noopEmail);
    auditService = new AuditService(auditRepo);
    routingService = new RoutingService(routingRepo, auditService);

    const casesService = new CasesService(casesRepo, {
      auditService,
      evidenceStorage: {
        async createSignedReadUrl({ evidenceId: evId }) {
          return {
            url: `https://storage.example.invalid/signed/${evId}?ttl=300`,
            expiresAt: new Date(Date.now() + 300_000).toISOString(),
          };
        },
      },
    });

    app = createApp({
      authService,
      staff: {
        roleLookup: deptRepo,
        auditService,
        departmentsService: new DepartmentsService(deptRepo, auditService),
        routingService,
        casesService,
        moderationService: new ModerationService(moderationRepo),
        analyticsService: new AnalyticsService(analyticsRepo),
      },
    });

    const roads = await deptRepo.createDepartment({
      name: 'Public Works & Roads',
      jurisdictionCode: 'ZONE-NORTH',
      isActive: true,
    });
    const inactive = await deptRepo.createDepartment({
      name: 'Archived Department',
      jurisdictionCode: 'ZONE-OLD',
      isActive: false,
    });
    const catRoads = await deptRepo.createCategory({
      code: 'ROAD_INFRASTRUCTURE',
      name: 'Road & Infrastructure',
      description: 'Damaged roads and potholes.',
      isActive: true,
    });
    const catOther = await deptRepo.createCategory({
      code: 'OTHER',
      name: 'Other',
      description: 'Unclassified civic reports.',
      isActive: true,
    });

    deptRoadsId = roads.id;
    deptInactiveId = inactive.id;
    catRoadsId = catRoads.id;
    catOtherId = catOther.id;

    flaggedReportId = crypto.randomUUID();
    evidenceId = crypto.randomUUID();
    const now = new Date();

    casesRepo.reports.push({
      id: flaggedReportId,
      publicReference: 'CS-MOD-1001',
      categoryId: catRoadsId,
      categoryCode: 'ROAD_INFRASTRUCTURE',
      categoryName: 'Road & Infrastructure',
      title: 'Flagged report with bystander photo',
      description: 'Synthetic test description flagged for personal data review.',
      observedAt: null,
      locationText: 'Central Square (fictional)',
      latitude: null,
      longitude: null,
      status: 'UNDER_REVIEW',
      priority: 'NORMAL',
      assignedDepartmentId: deptRoadsId,
      assignedDepartmentName: roads.name,
      assignedReviewerId: null,
      assignedReviewerName: null,
      isFlagged: true,
      moderationStatus: 'PENDING',
      resolutionSummary: null,
      createdAt: now,
      updatedAt: now,
    });

    casesRepo.evidence.push({
      id: evidenceId,
      reportId: flaggedReportId,
      originalFilename: 'street-sample.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: BigInt(45000),
      moderationStatus: 'PENDING',
      uploadedAt: now,
    });
  });

  async function registerUser(email: string, fullName: string) {
    const agent = request.agent(app);
    const csrf1 = await agent.get('/api/v1/auth/csrf').expect(200);
    const reg = await agent
      .post('/api/v1/auth/register')
      .set('X-CSRF-Token', csrf1.body.data.csrfToken as string)
      .send({
        fullName,
        email,
        mobileNumber: '+91 98765 43210',
        password: STAFF_PASSWORD,
        confirmPassword: STAFF_PASSWORD,
        acceptPrivacyPolicy: true,
      })
      .expect(201);
    const csrf2 = await agent.get('/api/v1/auth/csrf').expect(200);
    return {
      agent,
      csrfToken: csrf2.body.data.csrfToken as string,
      userId: reg.body.data.user.id as string,
    };
  }

  it('routes matching categories accurately, prioritizes jurisdiction match, skips inactive departments, and falls back to triage when unmatched', async () => {
    const admin = await registerUser('route.admin@example.com', 'Route Admin');
    await deptRepo.createRoleAssignment({ userId: admin.userId, departmentId: null, role: 'ADMIN' });

    const southDept = await deptRepo.createDepartment({
      name: 'South Works',
      jurisdictionCode: 'ZONE-SOUTH',
      isActive: true,
    });

    // Reject creating a routing rule targeting an inactive department
    await admin.agent
      .post('/api/v1/admin/routing-rules')
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ categoryId: catRoadsId, departmentId: deptInactiveId })
      .expect(400)
      .expect((res) => expect(res.body.error.code).toBe('INVALID_DEPARTMENT'));

    // Default fallback rule for ROAD_INFRASTRUCTURE
    await admin.agent
      .post('/api/v1/admin/routing-rules')
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ categoryId: catRoadsId, departmentId: deptRoadsId, sortOrder: 1 })
      .expect(201);

    // Specific jurisdiction rule overrides default
    await admin.agent
      .post('/api/v1/admin/routing-rules')
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        categoryId: catRoadsId,
        departmentId: southDept.id,
        jurisdictionCode: 'ZONE-SOUTH',
        sortOrder: 5,
      })
      .expect(201);

    // Exact jurisdiction match
    const southRes = await admin.agent
      .get(`/api/v1/admin/routing-rules/suggest?categoryId=${catRoadsId}&jurisdictionCode=ZONE-SOUTH`)
      .expect(200);
    expect(southRes.body.data.suggestion.matched).toBe(true);
    expect(southRes.body.data.suggestion.departmentId).toBe(southDept.id);

    // Unknown jurisdiction falls back to default rule
    const defaultRes = await admin.agent
      .get(`/api/v1/admin/routing-rules/suggest?categoryId=${catRoadsId}&jurisdictionCode=ZONE-EAST`)
      .expect(200);
    expect(defaultRes.body.data.suggestion.departmentId).toBe(deptRoadsId);

    // Category with no routing rule falls back safely to general triage (never rejected)
    const unmatchedRes = await admin.agent
      .get(`/api/v1/admin/routing-rules/suggest?categoryId=${catOtherId}`)
      .expect(200);
    expect(unmatchedRes.body.data.suggestion.matched).toBe(false);
    expect(unmatchedRes.body.data.suggestion.fallbackToTriage).toBe(true);
    expect(unmatchedRes.body.data.suggestion.departmentId).toBeNull();

    // Direct helper call also handles deactivated department gracefully
    southDept.isActive = false;
    const afterDeactivation = await routingService.suggestDepartment(catRoadsId, 'ZONE-SOUTH');
    expect(afterDeactivation.departmentId).toBe(deptRoadsId);
  });

  it('blocks unauthorized routing-rule and moderation mutations', async () => {
    const reviewer = await registerUser('rev.gov@example.com', 'Gov Reviewer');
    await deptRepo.createRoleAssignment({
      userId: reviewer.userId,
      departmentId: deptRoadsId,
      role: 'REVIEWER',
    });

    await reviewer.agent
      .post('/api/v1/admin/routing-rules')
      .set('X-CSRF-Token', reviewer.csrfToken)
      .send({ categoryId: catRoadsId, departmentId: deptRoadsId })
      .expect(403);

    await reviewer.agent
      .patch(`/api/v1/moderation/reports/${flaggedReportId}`)
      .set('X-CSRF-Token', reviewer.csrfToken)
      .send({ moderationStatus: 'REJECTED', reason: 'Unauthorized attempt' })
      .expect(403);

    await reviewer.agent
      .patch(`/api/v1/moderation/evidence/${evidenceId}`)
      .set('X-CSRF-Token', reviewer.csrfToken)
      .send({ moderationStatus: 'REJECTED', reason: 'Unauthorized attempt' })
      .expect(403);
  });

  it('validates moderation reasons, preserves flagged reports, restricts rejected evidence, and logs sensitive evidence access', async () => {
    const moderator = await registerUser('mod.gov@example.com', 'Gov Moderator');
    const reviewer = await registerUser('rev.ev@example.com', 'Roads Reviewer');
    await deptRepo.createRoleAssignment({
      userId: moderator.userId,
      departmentId: null,
      role: 'MODERATOR',
    });
    await deptRepo.createRoleAssignment({
      userId: reviewer.userId,
      departmentId: deptRoadsId,
      role: 'REVIEWER',
    });

    // Missing moderation reason fails validation
    await moderator.agent
      .patch(`/api/v1/moderation/evidence/${evidenceId}`)
      .set('X-CSRF-Token', moderator.csrfToken)
      .send({ moderationStatus: 'REJECTED', reason: 'no' })
      .expect(400);

    // Moderator queue includes description and category for review
    const queueRes = await moderator.agent.get('/api/v1/moderation/queue').expect(200);
    expect(queueRes.body.data.reports[0].description).toContain('personal data review');
    expect(queueRes.body.data.reports[0].categoryName).toBe('Road & Infrastructure');

    // Restrict evidence with reason category
    await moderator.agent
      .patch(`/api/v1/moderation/evidence/${evidenceId}`)
      .set('X-CSRF-Token', moderator.csrfToken)
      .send({
        moderationStatus: 'REJECTED',
        reasonCategory: 'PII_EXPOSURE',
        reason: 'Contains visible phone number and bystander face',
      })
      .expect(200);

    // Original report is preserved even if moderated/restricted
    await moderator.agent
      .patch(`/api/v1/moderation/reports/${flaggedReportId}`)
      .set('X-CSRF-Token', moderator.csrfToken)
      .send({
        moderationStatus: 'REJECTED',
        isFlagged: false,
        reasonCategory: 'UNSUPPORTED_ACCUSATION',
        reason: 'Report named a private individual without evidence',
      })
      .expect(200);
    expect(await casesRepo.findReportById(flaggedReportId)).not.toBeNull();

    // Ordinary reviewer is BLOCKED from accessing REJECTED evidence
    await reviewer.agent
      .post(`/api/v1/staff/reports/${flaggedReportId}/evidence-access`)
      .set('X-CSRF-Token', reviewer.csrfToken)
      .send({ evidenceId, reason: 'Checking attached photo for repair work' })
      .expect(403)
      .expect((res) => expect(res.body.error.code).toBe('EVIDENCE_RESTRICTED'));

    // Moderator CAN request short-lived link for review, and it is audited without storage keys
    const accessRes = await moderator.agent
      .post(`/api/v1/staff/reports/${flaggedReportId}/evidence-access`)
      .set('X-CSRF-Token', moderator.csrfToken)
      .send({ evidenceId, reason: 'Second-level moderation review verification' })
      .expect(200);
    expect(accessRes.body.data.access.url).toContain('signed/');
    expect(accessRes.body.data.access.storageKey).toBeUndefined();

    const evAudit = auditRepo.logs.find((l) => l.action === 'EVIDENCE_ACCESS_REQUESTED');
    expect(evAudit).toBeDefined();
    expect(evAudit?.actorUserId).toBe(moderator.userId);
    expect(evAudit?.reason).toContain('Second-level moderation');
  });

  it('enforces strict audit log access permissions, specific status audit actions, pagination, and PII redaction', async () => {
    const admin = await registerUser('audit.admin@example.com', 'Audit Admin');
    const moderator = await registerUser('audit.mod@example.com', 'Audit Mod');
    await deptRepo.createRoleAssignment({ userId: admin.userId, departmentId: null, role: 'ADMIN' });
    await deptRepo.createRoleAssignment({ userId: moderator.userId, departmentId: null, role: 'MODERATOR' });

    // Non-admin cannot read audit logs
    await moderator.agent.get('/api/v1/admin/audit-logs').expect(403);

    // Reject a report to confirm specific CASE_REJECTED audit action
    await admin.agent
      .patch(`/api/v1/staff/reports/${flaggedReportId}/status`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ status: 'REJECTED', note: 'Out of civic portal scope' })
      .expect(200);

    // Verify PII & secrets are never stored in audit logs
    await auditService.record({
      actorUserId: admin.userId,
      action: 'SENSITIVE_CHECK',
      resourceType: 'SYSTEM',
      metadata: {
        password: 'do-not-store-password',
        token: 'do-not-store-token',
        contactEmail: 'citizen@example.com',
        phone: '+91 90000 00000',
        safeNote: 'ok',
      },
    });

    const filteredRes = await admin.agent
      .get('/api/v1/admin/audit-logs?action=CASE_REJECTED&resourceType=REPORT&page=1&limit=10')
      .expect(200);
    expect(filteredRes.body.data.items).toHaveLength(1);
    expect(filteredRes.body.data.pagination.totalPages).toBe(1);

    const sensitiveRes = await admin.agent
      .get('/api/v1/admin/audit-logs?action=SENSITIVE_CHECK')
      .expect(200);
    const meta = sensitiveRes.body.data.items[0].metadata;
    expect(meta.password).toBe('[REDACTED]');
    expect(meta.token).toBe('[REDACTED]');
    expect(meta.contactEmail).toBe('[REDACTED]');
    expect(meta.phone).toBe('[REDACTED]');
    expect(meta.safeNote).toBe('ok');
  });
});
