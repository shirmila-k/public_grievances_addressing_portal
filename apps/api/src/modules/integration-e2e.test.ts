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

describe('CivicSignal Phase 5 — End-to-End Integration, Analytics Thresholds & Privacy', () => {
  let authRepo: InMemoryAuthRepository;
  let auditRepo: InMemoryAuditRepository;
  let deptRepo: InMemoryDepartmentsRepository;
  let routingService: RoutingService;
  let casesRepo: InMemoryCasesRepository;
  let app: ReturnType<typeof createApp>;

  let deptRoadsId: string;
  let deptSanitationId: string;
  let catSanitationId: string;

  const STAFF_PASSWORD = 'StaffPassword!1';

  beforeEach(async () => {
    authRepo = new InMemoryAuthRepository();
    auditRepo = new InMemoryAuditRepository();
    deptRepo = new InMemoryDepartmentsRepository(authRepo);
    const routingRepo = new InMemoryRoutingRepository(deptRepo);
    casesRepo = new InMemoryCasesRepository(deptRepo, auditRepo, authRepo);
    const moderationRepo = new InMemoryModerationRepository(casesRepo, auditRepo);
    const analyticsRepo = new InMemoryAnalyticsRepository(casesRepo);

    const noopEmail: EmailService = { async sendPasswordResetEmail() {} };
    const authService = new AuthService(authRepo, noopEmail);
    const auditService = new AuditService(auditRepo);
    routingService = new RoutingService(routingRepo, auditService);

    app = createApp({
      authService,
      staff: {
        roleLookup: deptRepo,
        auditService,
        departmentsService: new DepartmentsService(deptRepo, auditService),
        routingService,
        casesService: new CasesService(casesRepo, { auditService }),
        moderationService: new ModerationService(moderationRepo),
        analyticsService: new AnalyticsService(analyticsRepo),
      },
    });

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
    const catSan = await deptRepo.createCategory({
      code: 'WASTE_SANITATION',
      name: 'Waste & Sanitation',
      description: 'Overflowing waste and public sanitation.',
      isActive: true,
    });

    deptRoadsId = roads.id;
    deptSanitationId = sanitation.id;
    catSanitationId = catSan.id;

    await routingRepo.createRule({
      categoryId: catSanitationId,
      departmentId: deptSanitationId,
      jurisdictionCode: null,
      priorityOverride: 'HIGH',
      sortOrder: 1,
      isActive: true,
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

  it('executes the full synthetic citizen-to-staff-to-citizen public-safe lifecycle', async () => {
    const admin = await registerUser('e2e.admin@example.com', 'E2E Admin');
    const moderator = await registerUser('e2e.mod@example.com', 'E2E Moderator');
    const sanReviewer = await registerUser('e2e.san@example.com', 'Sanitation Reviewer');
    const roadsReviewer = await registerUser('e2e.roads@example.com', 'Roads Reviewer');

    await deptRepo.createRoleAssignment({ userId: admin.userId, departmentId: null, role: 'ADMIN' });
    await deptRepo.createRoleAssignment({ userId: moderator.userId, departmentId: null, role: 'MODERATOR' });
    await deptRepo.createRoleAssignment({ userId: sanReviewer.userId, departmentId: deptSanitationId, role: 'REVIEWER' });
    await deptRepo.createRoleAssignment({ userId: roadsReviewer.userId, departmentId: deptRoadsId, role: 'REVIEWER' });

    // 1–3 & 5. Simulated citizen report intake calling Developer B routing helper
    const suggestion = await routingService.suggestDepartment(catSanitationId);
    expect(suggestion.matched).toBe(true);
    expect(suggestion.departmentId).toBe(deptSanitationId);

    const submittedAt = new Date(Date.now() - 4 * 3_600_000);
    const reportId = crypto.randomUUID();
    const publicReference = 'CS-E2E-7K4P';
    casesRepo.reports.push({
      id: reportId,
      publicReference,
      categoryId: catSanitationId,
      categoryCode: 'WASTE_SANITATION',
      categoryName: 'Waste & Sanitation',
      title: 'Overflowing waste near public park',
      description: 'Synthetic E2E report: waste bin overflowing near North Park gate.',
      observedAt: submittedAt,
      locationText: 'North Park Gate (fictional)',
      latitude: 12.9,
      longitude: 77.6,
      status: 'SUBMITTED',
      priority: suggestion.priorityOverride ?? 'NORMAL',
      assignedDepartmentId: suggestion.departmentId,
      assignedDepartmentName: suggestion.departmentName,
      assignedReviewerId: null,
      assignedReviewerName: null,
      isFlagged: true,
      moderationStatus: 'PENDING',
      resolutionSummary: null,
      createdAt: submittedAt,
      updatedAt: submittedAt,
    });
    casesRepo.events.push({
      id: crypto.randomUUID(),
      reportId,
      actorUserId: null,
      actorDisplayName: null,
      eventType: 'SUBMITTED',
      fromStatus: null,
      toStatus: 'SUBMITTED',
      isPublic: true,
      note: 'Your report has been received by CivicSignal.',
      createdAt: submittedAt,
    });

    // 4. Appears in authorized Sanitation queue, NOT in Roads queue
    const sanQueue = await sanReviewer.agent.get('/api/v1/staff/reports').expect(200);
    expect(sanQueue.body.data.items.some((r: { id: string }) => r.id === reportId)).toBe(true);
    const roadsQueue = await roadsReviewer.agent.get('/api/v1/staff/reports').expect(200);
    expect(roadsQueue.body.data.items).toHaveLength(0);
    // Changing report ID does not bypass department authorization
    await roadsReviewer.agent.get(`/api/v1/staff/reports/${reportId}`).expect(403);

    // 6. Reviewer opens case — identity hidden even for Admin
    const adminDetail = await admin.agent.get(`/api/v1/staff/reports/${reportId}`).expect(200);
    expect(adminDetail.body.data.report.reporter).toEqual({ identityVisible: false });
    expect(adminDetail.body.data.report.contactEmail).toBeUndefined();

    // 7. Reviewer assigns self & adds internal note (must stay hidden from citizen!)
    await sanReviewer.agent
      .patch(`/api/v1/staff/reports/${reportId}/assignment`)
      .set('X-CSRF-Token', sanReviewer.csrfToken)
      .send({ departmentId: deptSanitationId, reviewerId: sanReviewer.userId })
      .expect(200);
    await sanReviewer.agent
      .post(`/api/v1/staff/reports/${reportId}/notes`)
      .set('X-CSRF-Token', sanReviewer.csrfToken)
      .send({ note: 'INTERNAL ONLY: truck dispatched at 07:00', isPublic: false })
      .expect(201);

    // 8–9. Progress through lifecycle
    for (const step of [
      { status: 'TRIAGE', isPublic: true },
      { status: 'UNDER_REVIEW', isPublic: true },
      { status: 'ASSIGNED', isPublic: true },
      { status: 'IN_PROGRESS', isPublic: true },
    ]) {
      await sanReviewer.agent
        .patch(`/api/v1/staff/reports/${reportId}/status`)
        .set('X-CSRF-Token', sanReviewer.csrfToken)
        .send(step)
        .expect(200);
    }

    // 10. Moderator reviews flagged item
    await moderator.agent
      .patch(`/api/v1/moderation/reports/${reportId}`)
      .set('X-CSRF-Token', moderator.csrfToken)
      .send({
        moderationStatus: 'APPROVED',
        isFlagged: false,
        reason: 'Verified no personal data exposure',
      })
      .expect(200);

    // 11. Reviewer resolves with mandatory summary
    await sanReviewer.agent
      .patch(`/api/v1/staff/reports/${reportId}/status`)
      .set('X-CSRF-Token', sanReviewer.csrfToken)
      .send({
        status: 'RESOLVED',
        isPublic: true,
        note: 'Waste cleared and bin replaced by municipal sanitation team.',
      })
      .expect(200);

    // 12. Verify citizen-safe timeline projection (Developer A contract: isPublic=true, no actor fields)
    const fullEvents = await casesRepo.findEventsForReport(reportId);
    const citizenSafeTimeline = fullEvents
      .filter((e) => e.isPublic)
      .map((e) => ({
        eventType: e.eventType,
        toStatus: e.toStatus,
        note: e.note,
        createdAt: e.createdAt.toISOString(),
      }));

    expect(citizenSafeTimeline.some((e) => e.toStatus === 'RESOLVED')).toBe(true);
    expect(
      citizenSafeTimeline.some((e) => e.note?.includes('INTERNAL ONLY')),
    ).toBe(false);
    expect(
      citizenSafeTimeline.some((e) => e.note?.includes('no personal data exposure')),
    ).toBe(false);

    // Audit records exist for assignment, transitions, moderation, and resolution
    expect(auditRepo.logs.some((l) => l.action === 'CASE_ASSIGNED')).toBe(true);
    expect(auditRepo.logs.some((l) => l.action === 'MODERATION_APPROVED')).toBe(true);
    expect(auditRepo.logs.some((l) => l.action === 'CASE_RESOLVED')).toBe(true);
  });

  it('computes real analytics medians, ageing buckets, resolution trends, and applies minimum-count privacy suppression', async () => {
    const admin = await registerUser('analytics.admin@example.com', 'Analytics Admin');
    await deptRepo.createRoleAssignment({ userId: admin.userId, departmentId: null, role: 'ADMIN' });

    const now = Date.now();
    // 3 reports in Sanitation (meets threshold = 3 -> shown)
    for (let i = 0; i < 3; i += 1) {
      const createdAt = new Date(now - (i === 0 ? 1 : i === 1 ? 5 : 40) * 86_400_000);
      const id = crypto.randomUUID();
      casesRepo.reports.push({
        id,
        publicReference: `CS-AN-${i}`,
        categoryId: catSanitationId,
        categoryCode: 'WASTE_SANITATION',
        categoryName: 'Waste & Sanitation',
        title: `Synthetic analytics case ${i}`,
        description: 'Synthetic description for analytics testing.',
        observedAt: null,
        locationText: 'Zone North',
        latitude: null,
        longitude: null,
        status: i === 0 ? 'RESOLVED' : 'UNDER_REVIEW',
        priority: 'NORMAL',
        assignedDepartmentId: deptSanitationId,
        assignedDepartmentName: 'Sanitation & Waste',
        assignedReviewerId: null,
        assignedReviewerName: null,
        isFlagged: false,
        moderationStatus: 'APPROVED',
        resolutionSummary: i === 0 ? 'Cleared' : null,
        createdAt,
        updatedAt: createdAt,
      });

      casesRepo.events.push({
        id: crypto.randomUUID(),
        reportId: id,
        actorUserId: admin.userId,
        eventType: 'STATUS_CHANGED',
        fromStatus: 'SUBMITTED',
        toStatus: 'UNDER_REVIEW',
        isPublic: true,
        note: null,
        createdAt: new Date(createdAt.getTime() + 2 * 3_600_000),
      });
      casesRepo.events.push({
        id: crypto.randomUUID(),
        reportId: id,
        actorUserId: admin.userId,
        eventType: 'ASSIGNED',
        fromStatus: null,
        toStatus: 'ASSIGNED',
        isPublic: false,
        note: null,
        createdAt: new Date(createdAt.getTime() + 4 * 3_600_000),
      });
      if (i === 0) {
        casesRepo.events.push({
          id: crypto.randomUUID(),
          reportId: id,
          actorUserId: admin.userId,
          eventType: 'STATUS_CHANGED',
          fromStatus: 'IN_PROGRESS',
          toStatus: 'RESOLVED',
          isPublic: true,
          note: 'Cleared',
          createdAt: new Date(now),
        });
      }
    }

    // 1 report in Roads (< threshold 3 -> MUST be suppressed)
    casesRepo.reports.push({
      id: crypto.randomUUID(),
      publicReference: 'CS-AN-SMALL',
      categoryId: crypto.randomUUID(),
      categoryCode: 'OTHER',
      categoryName: 'Other',
      title: 'Single small-bucket case',
      description: 'Should be suppressed in granular breakdowns.',
      observedAt: null,
      locationText: 'Zone North',
      latitude: null,
      longitude: null,
      status: 'SUBMITTED',
      priority: 'LOW',
      assignedDepartmentId: deptRoadsId,
      assignedDepartmentName: 'Public Works & Roads',
      assignedReviewerId: null,
      assignedReviewerName: null,
      isFlagged: false,
      moderationStatus: 'APPROVED',
      resolutionSummary: null,
      createdAt: new Date(now - 10 * 86_400_000),
      updatedAt: new Date(now - 10 * 86_400_000),
    });

    const res = await admin.agent.get('/api/v1/admin/analytics/summary').expect(200);
    const summary = res.body.data.summary;

    expect(summary.totalReports).toBe(4);
    expect(summary.privacyThreshold).toBe(3);
    expect(summary.kpis.resolvedCases).toBe(1);
    expect(summary.kpis.pendingCases).toBe(3);
    expect(summary.medianHoursToFirstReview).toBe(2);
    expect(summary.medianHoursToAssignment).toBe(4);
    expect(summary.resolutionTrend).toHaveLength(1);
    expect(summary.resolutionTrend[0].resolvedCount).toBe(1);

    // Ageing buckets cover the 3 open reports (5d, 10d, 40d)
    const bucket = (key: string) =>
      summary.caseAgeing.find((b: { key: string; count: number }) => b.key === key)?.count;
    expect(bucket('0-2d')).toBe(0);
    expect(bucket('3-7d')).toBe(1);
    expect(bucket('8-30d')).toBe(1);
    expect(bucket('30+d')).toBe(1);

    // Threshold check: Sanitation (3) shown; Roads (1) suppressed
    const sanDept = summary.byDepartment.find(
      (d: { departmentId: string }) => d.departmentId === deptSanitationId,
    );
    const roadsDept = summary.byDepartment.find(
      (d: { departmentId: string }) => d.departmentId === deptRoadsId,
    );
    expect(sanDept.count).toBe(3);
    expect(sanDept.suppressed).toBe(false);
    expect(roadsDept.count).toBeNull();
    expect(roadsDept.suppressed).toBe(true);
  });
});
