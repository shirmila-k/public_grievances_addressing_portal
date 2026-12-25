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

describe('CivicSignal Developer B — Staff Auth, RBAC, Department Scope & Audit API', () => {
  let authRepo: InMemoryAuthRepository;
  let auditRepo: InMemoryAuditRepository;
  let deptRepo: InMemoryDepartmentsRepository;
  let routingRepo: InMemoryRoutingRepository;
  let casesRepo: InMemoryCasesRepository;
  let moderationRepo: InMemoryModerationRepository;
  let analyticsRepo: InMemoryAnalyticsRepository;
  let auditService: AuditService;
  let app: ReturnType<typeof createApp>;

  let deptRoadsId: string;
  let deptSanitationId: string;
  let categoryRoadsId: string;
  let roadsReportId: string;
  let sanitationReportId: string;
  let pendingEvidenceId: string;

  const STAFF_PASSWORD = 'StaffPassword!1';

  beforeEach(async () => {
    authRepo = new InMemoryAuthRepository();
    auditRepo = new InMemoryAuditRepository();
    deptRepo = new InMemoryDepartmentsRepository(authRepo);
    routingRepo = new InMemoryRoutingRepository(deptRepo);
    casesRepo = new InMemoryCasesRepository(deptRepo, auditRepo);
    moderationRepo = new InMemoryModerationRepository(casesRepo, auditRepo);
    analyticsRepo = new InMemoryAnalyticsRepository(casesRepo);

    const noopEmail: EmailService = {
      async sendPasswordResetEmail() {},
    };
    const authService = new AuthService(authRepo, noopEmail);
    auditService = new AuditService(auditRepo);
    const departmentsService = new DepartmentsService(deptRepo, auditService);
    const routingService = new RoutingService(routingRepo, auditService);
    const casesService = new CasesService(casesRepo);
    const moderationService = new ModerationService(moderationRepo);
    const analyticsService = new AnalyticsService(analyticsRepo);

    app = createApp({
      authService,
      staff: {
        roleLookup: deptRepo,
        auditService,
        departmentsService,
        routingService,
        casesService,
        moderationService,
        analyticsService,
      },
    });

    // Seed synthetic departments & categories
    const roads = await deptRepo.createDepartment({
      name: 'Public Works & Roads',
      jurisdictionCode: 'ZONE-NORTH',
      isActive: true,
    });
    const sanitation = await deptRepo.createDepartment({
      name: 'Sanitation & Waste',
      jurisdictionCode: 'ZONE-NORTH',
      isActive: true,
    });
    deptRoadsId = roads.id;
    deptSanitationId = sanitation.id;

    const catRoads = await deptRepo.createCategory({
      code: 'ROAD_INFRASTRUCTURE',
      name: 'Road & Infrastructure',
      description: 'Damaged roads and potholes.',
      isActive: true,
    });
    categoryRoadsId = catRoads.id;

    // Seed fictional reports in separate departments
    const now = new Date();
    roadsReportId = crypto.randomUUID();
    sanitationReportId = crypto.randomUUID();
    pendingEvidenceId = crypto.randomUUID();

    casesRepo.reports.push(
      {
        id: roadsReportId,
        publicReference: 'CS-TEST-ROADS',
        categoryId: categoryRoadsId,
        categoryCode: 'ROAD_INFRASTRUCTURE',
        categoryName: 'Road & Infrastructure',
        title: 'Pothole near fictional park',
        description: 'Synthetic test road report with sufficient description text.',
        observedAt: null,
        locationText: 'Park Avenue Sector 1 (fictional)',
        latitude: 12.9,
        longitude: 77.6,
        status: 'UNDER_REVIEW',
        priority: 'HIGH',
        assignedDepartmentId: deptRoadsId,
        assignedDepartmentName: roads.name,
        assignedReviewerId: null,
        assignedReviewerName: null,
        isFlagged: true,
        moderationStatus: 'PENDING',
        resolutionSummary: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: sanitationReportId,
        publicReference: 'CS-TEST-SAN',
        categoryId: categoryRoadsId,
        categoryCode: 'WASTE_SANITATION',
        categoryName: 'Waste & Sanitation',
        title: 'Overflowing bin near bus stop',
        description: 'Synthetic test sanitation report with sufficient description text.',
        observedAt: null,
        locationText: 'West Stop Sector 2 (fictional)',
        latitude: 12.91,
        longitude: 77.61,
        status: 'IN_PROGRESS',
        priority: 'NORMAL',
        assignedDepartmentId: deptSanitationId,
        assignedDepartmentName: sanitation.name,
        assignedReviewerId: null,
        assignedReviewerName: null,
        isFlagged: false,
        moderationStatus: 'APPROVED',
        resolutionSummary: null,
        createdAt: now,
        updatedAt: now,
      },
    );

    casesRepo.evidence.push({
      id: pendingEvidenceId,
      reportId: roadsReportId,
      originalFilename: 'park-photo.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: BigInt(102400),
      moderationStatus: 'PENDING',
      uploadedAt: now,
    });
  });

  async function registerAndLogin(email: string, fullName = 'Demo User') {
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
        password: STAFF_PASSWORD,
        confirmPassword: STAFF_PASSWORD,
        acceptPrivacyPolicy: true,
      })
      .expect(201);

    const userId = regRes.body.data.user.id as string;
    // Refresh CSRF token issued after register
    const freshCsrf = await agent.get('/api/v1/auth/csrf').expect(200);
    return { agent, csrfToken: freshCsrf.body.data.csrfToken as string, userId };
  }

  it('rejects unauthenticated access to all protected staff, moderation, and admin endpoints', async () => {
    await request(app).get('/api/v1/staff/me').expect(401);
    await request(app).get('/api/v1/staff/reports').expect(401);
    await request(app).get(`/api/v1/staff/reports/${roadsReportId}`).expect(401);
    await request(app).get('/api/v1/moderation/queue').expect(401);
    await request(app).get('/api/v1/admin/departments').expect(401);
    await request(app).get('/api/v1/admin/staff-roles').expect(401);
    await request(app).get('/api/v1/admin/audit-logs').expect(401);
    await request(app).get('/api/v1/admin/analytics/summary').expect(401);
  });

  it('denies citizen-only authenticated users from staff endpoints', async () => {
    const { agent } = await registerAndLogin('citizen@example.com', 'Citizen Only');

    const res = await agent.get('/api/v1/staff/me').expect(403);
    expect(res.body.error.code).toBe('STAFF_ACCESS_REQUIRED');

    await agent.get('/api/v1/staff/reports').expect(403);
    await agent.get('/api/v1/moderation/queue').expect(403);
    await agent.get('/api/v1/admin/departments').expect(403);
  });

  it('enforces department scoping so a reviewer cannot view or modify another department case', async () => {
    const { agent, csrfToken, userId } = await registerAndLogin(
      'roads.reviewer@example.com',
      'Roads Reviewer',
    );
    await deptRepo.createRoleAssignment({
      userId,
      departmentId: deptRoadsId,
      role: 'REVIEWER',
    });

    // Can see own identity & scope
    const meRes = await agent.get('/api/v1/staff/me').expect(200);
    expect(meRes.body.data.staff.roles).toEqual(['REVIEWER']);
    expect(meRes.body.data.staff.scopedDepartmentIds).toEqual([deptRoadsId]);

    // List only returns roads department report
    const listRes = await agent.get('/api/v1/staff/reports').expect(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.items[0].id).toBe(roadsReportId);

    // Filtering explicitly by another department is denied
    const crossListRes = await agent
      .get(`/api/v1/staff/reports?departmentId=${deptSanitationId}`)
      .expect(403);
    expect(crossListRes.body.error.code).toBe('DEPARTMENT_SCOPE_FORBIDDEN');

    // Detail of own department case succeeds and hides reporter identity
    const detailRes = await agent.get(`/api/v1/staff/reports/${roadsReportId}`).expect(200);
    expect(detailRes.body.data.report.reporter).toEqual({ identityVisible: false });
    expect(detailRes.body.data.report.reporterUserId).toBeUndefined();

    // Detail of another department case is denied
    const crossDetail = await agent
      .get(`/api/v1/staff/reports/${sanitationReportId}`)
      .expect(403);
    expect(crossDetail.body.error.code).toBe('DEPARTMENT_SCOPE_FORBIDDEN');

    // Status update on another department case is denied
    await agent
      .patch(`/api/v1/staff/reports/${sanitationReportId}/status`)
      .set('X-CSRF-Token', csrfToken)
      .send({ status: 'RESOLVED', note: 'Attempting cross-dept update' })
      .expect(403);

    // Reviewer cannot reassign a case to another department
    await agent
      .patch(`/api/v1/staff/reports/${roadsReportId}/assignment`)
      .set('X-CSRF-Token', csrfToken)
      .send({ departmentId: deptSanitationId, reason: 'Moving to another team' })
      .expect(403);
  });

  it('denies inactive staff accounts from accessing staff features', async () => {
    const { agent, userId } = await registerAndLogin(
      'inactive.staff@example.com',
      'Inactive Staff',
    );
    await deptRepo.createRoleAssignment({
      userId,
      departmentId: deptRoadsId,
      role: 'REVIEWER',
    });

    // Deactivate account directly in repository
    const user = authRepo.users.find((u) => u.id === userId)!;
    user.isActive = false;

    const res = await agent.get('/api/v1/staff/reports').expect(401);
    expect(res.body.error.code).toBe('ACCOUNT_DISABLED');
  });

  it('blocks reviewers from accessing admin or moderation routes, and blocks moderators from admin routes', async () => {
    const reviewer = await registerAndLogin('rev@example.com', 'Reviewer');
    await deptRepo.createRoleAssignment({
      userId: reviewer.userId,
      departmentId: deptRoadsId,
      role: 'REVIEWER',
    });

    await reviewer.agent.get('/api/v1/moderation/queue').expect(403);
    await reviewer.agent.get('/api/v1/admin/departments').expect(403);
    await reviewer.agent.get('/api/v1/admin/audit-logs').expect(403);
    await reviewer.agent.get('/api/v1/admin/analytics/summary').expect(403);
    await reviewer.agent
      .post('/api/v1/admin/staff-roles')
      .set('X-CSRF-Token', reviewer.csrfToken)
      .send({
        userId: reviewer.userId,
        departmentId: null,
        role: 'ADMIN',
        reason: 'Self elevation attempt',
      })
      .expect(403);

    const moderator = await registerAndLogin('mod@example.com', 'Moderator');
    await deptRepo.createRoleAssignment({
      userId: moderator.userId,
      departmentId: null,
      role: 'MODERATOR',
    });

    // Moderator CAN access moderation queue and approve/reject evidence
    const queueRes = await moderator.agent.get('/api/v1/moderation/queue').expect(200);
    expect(queueRes.body.data.reports).toHaveLength(1);
    expect(queueRes.body.data.evidence).toHaveLength(1);

    await moderator.agent
      .patch(`/api/v1/moderation/evidence/${pendingEvidenceId}`)
      .set('X-CSRF-Token', moderator.csrfToken)
      .send({
        moderationStatus: 'REJECTED',
        reason: 'Contains identifiable bystander face',
      })
      .expect(200);

    // Moderator CANNOT perform administrator-only operations
    await moderator.agent.get('/api/v1/admin/departments').expect(403);
    await moderator.agent.get('/api/v1/admin/staff-roles').expect(403);
    await moderator.agent.get('/api/v1/admin/audit-logs').expect(403);
    await moderator.agent.get('/api/v1/admin/analytics/summary').expect(403);
    await moderator.agent
      .post('/api/v1/admin/staff-roles')
      .set('X-CSRF-Token', moderator.csrfToken)
      .send({
        userId: moderator.userId,
        departmentId: null,
        role: 'ADMIN',
        reason: 'Unauthorized role grant',
      })
      .expect(403);

    // Verify moderation action created an audit log entry
    const modAudit = auditRepo.logs.find((l) => l.action === 'EVIDENCE_MODERATED');
    expect(modAudit).toBeDefined();
    expect(modAudit?.actorUserId).toBe(moderator.userId);
  });

  it('prevents a department-scoped admin from acting as a global platform admin', async () => {
    const scopedAdmin = await registerAndLogin('scoped.admin@example.com', 'Scoped Admin');
    await deptRepo.createRoleAssignment({
      userId: scopedAdmin.userId,
      departmentId: deptRoadsId,
      role: 'ADMIN',
    });

    await scopedAdmin.agent.get('/api/v1/admin/departments').expect(403);
    await scopedAdmin.agent.get('/api/v1/admin/staff-roles').expect(403);
    await scopedAdmin.agent.get('/api/v1/admin/audit-logs').expect(403);
  });

  it('allows global admin to manage departments, routing rules, roles, audit logs, and aggregate analytics', async () => {
    const admin = await registerAndLogin('admin@example.com', 'Platform Admin');
    const targetUser = await registerAndLogin('newstaff@example.com', 'New Staff');
    await deptRepo.createRoleAssignment({
      userId: admin.userId,
      departmentId: null,
      role: 'ADMIN',
    });

    // Create department
    const deptRes = await admin.agent
      .post('/api/v1/admin/departments')
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ name: 'Street Lighting', jurisdictionCode: 'zone-south' })
      .expect(201);
    const newDeptId = deptRes.body.data.department.id as string;
    expect(deptRes.body.data.department.jurisdictionCode).toBe('ZONE-SOUTH');

    // Create routing rule
    await admin.agent
      .post('/api/v1/admin/routing-rules')
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ categoryId: categoryRoadsId, departmentId: newDeptId, sortOrder: 2 })
      .expect(201);

    // Assign REVIEWER role with valid department
    await admin.agent
      .post('/api/v1/admin/staff-roles')
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        userId: targetUser.userId,
        departmentId: newDeptId,
        role: 'REVIEWER',
        reason: 'Onboarding lighting reviewer for Zone South',
      })
      .expect(201);

    // Analytics summary returns aggregate counts only (no PII)
    const analyticsRes = await admin.agent
      .get('/api/v1/admin/analytics/summary')
      .expect(200);
    expect(analyticsRes.body.data.summary.totalReports).toBe(2);
    expect(analyticsRes.body.data.summary.flaggedReports).toBe(1);

    // Audit logs viewer returns recorded actions
    const auditRes = await admin.agent.get('/api/v1/admin/audit-logs').expect(200);
    expect(auditRes.body.data.items.length).toBeGreaterThanOrEqual(3);
  });

  it('rejects invalid inputs, invalid transitions, missing reasons, and redacts sensitive audit metadata', async () => {
    const admin = await registerAndLogin('validator.admin@example.com', 'Admin');
    await deptRepo.createRoleAssignment({
      userId: admin.userId,
      departmentId: null,
      role: 'ADMIN',
    });

    // Invalid UUID param
    const badId = await admin.agent.get('/api/v1/staff/reports/not-a-uuid').expect(400);
    expect(badId.body.error.code).toBe('VALIDATION_ERROR');

    // Reviewer role without departmentId is rejected
    const badRole = await admin.agent
      .post('/api/v1/admin/staff-roles')
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        userId: admin.userId,
        departmentId: null,
        role: 'REVIEWER',
        reason: 'Testing reviewer validation rule',
      })
      .expect(400);
    expect(badRole.body.error.code).toBe('VALIDATION_ERROR');

    // Invalid status transition (UNDER_REVIEW -> RESOLVED directly) is rejected
    const badTransition = await admin.agent
      .patch(`/api/v1/staff/reports/${roadsReportId}/status`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ status: 'RESOLVED', note: 'Trying to skip workflow states' })
      .expect(400);
    expect(badTransition.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    // Valid transition requiring a note fails when note is omitted
    const missingNote = await admin.agent
      .patch(`/api/v1/staff/reports/${roadsReportId}/status`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ status: 'REJECTED' })
      .expect(400);
    expect(missingNote.body.error.code).toBe('TRANSITION_NOTE_REQUIRED');

    // Audit metadata redacts secrets and contact info automatically
    const savedAudit = await auditService.record({
      actorUserId: admin.userId,
      action: 'SECURITY_REDACTION_CHECK',
      resourceType: 'SYSTEM',
      metadata: {
        password: 'plaintext-secret-value',
        sessionToken: 'opaque-token',
        contactEmail: 'reporter@example.com',
        contactPhone: '+91 98765 00000',
        safeField: 'allowed-value',
      },
    });
    expect(savedAudit.metadata.password).toBe('[REDACTED]');
    expect(savedAudit.metadata.sessionToken).toBe('[REDACTED]');
    expect(savedAudit.metadata.contactEmail).toBe('[REDACTED]');
    expect(savedAudit.metadata.contactPhone).toBe('[REDACTED]');
    expect(savedAudit.metadata.safeField).toBe('allowed-value');
  });

  it('returns scoped dashboard summary counts, filters, search, pagination, and hides storageKey on case detail', async () => {
    const admin = await registerAndLogin('dash.admin@example.com', 'Dash Admin');
    await deptRepo.createRoleAssignment({
      userId: admin.userId,
      departmentId: null,
      role: 'ADMIN',
    });

    const roadsReviewer = await registerAndLogin('dash.rev@example.com', 'Dash Reviewer');
    await deptRepo.createRoleAssignment({
      userId: roadsReviewer.userId,
      departmentId: deptRoadsId,
      role: 'REVIEWER',
    });

    // Global admin dashboard summary includes both departments
    const adminSummary = await admin.agent
      .get('/api/v1/staff/dashboard/summary')
      .expect(200);
    expect(adminSummary.body.data.summary.scope).toBe('GLOBAL');
    expect(adminSummary.body.data.summary.counts.totalCases).toBe(2);
    expect(adminSummary.body.data.summary.counts.underReview).toBe(1);
    expect(adminSummary.body.data.summary.counts.inProgress).toBe(1);
    expect(adminSummary.body.data.summary.counts.awaitingAction).toBe(1);

    // Scoped reviewer dashboard summary counts only own department
    const revSummary = await roadsReviewer.agent
      .get('/api/v1/staff/dashboard/summary')
      .expect(200);
    expect(revSummary.body.data.summary.scope).toBe('DEPARTMENT');
    expect(revSummary.body.data.summary.counts.totalCases).toBe(1);
    expect(revSummary.body.data.summary.counts.underReview).toBe(1);
    expect(revSummary.body.data.summary.counts.inProgress).toBe(0);

    // Search + filter + pagination on backend
    const searchRes = await admin.agent
      .get('/api/v1/staff/reports?search=pothole&priority=HIGH&page=1&limit=1')
      .expect(200);
    expect(searchRes.body.data.items).toHaveLength(1);
    expect(searchRes.body.data.items[0].publicReference).toBe('CS-TEST-ROADS');
    expect(searchRes.body.data.items[0].locationLabel).toContain('Park Avenue');
    expect(searchRes.body.data.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 1,
      totalPages: 1,
    });

    const pageRes = await admin.agent
      .get('/api/v1/staff/reports?page=1&limit=1')
      .expect(200);
    expect(pageRes.body.data.items).toHaveLength(1);
    expect(pageRes.body.data.pagination.total).toBe(2);
    expect(pageRes.body.data.pagination.totalPages).toBe(2);

    // Case detail hides storageKey and reporter contact details
    const detailRes = await admin.agent
      .get(`/api/v1/staff/reports/${roadsReportId}`)
      .expect(200);
    expect(detailRes.body.data.report.evidence[0].storageKey).toBeUndefined();
    expect(detailRes.body.data.report.reporter).toEqual({ identityVisible: false });
    expect(detailRes.body.data.report.contactEmail).toBeUndefined();
  });
});
