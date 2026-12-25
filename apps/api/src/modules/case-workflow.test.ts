import crypto from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import type { ReportStatus } from '../contracts/enums.js';
import type { EmailService } from '../lib/email.js';
import { AnalyticsService } from './analytics/analytics.service.js';
import { InMemoryAnalyticsRepository } from './analytics/in-memory-analytics.repository.js';
import { AuditService } from './audit/audit.service.js';
import { InMemoryAuditRepository } from './audit/in-memory-audit.repository.js';
import { AuthService } from './auth/auth.service.js';
import { InMemoryAuthRepository } from './auth/in-memory-auth.repository.js';
import {
  ALLOWED_STATUS_TRANSITIONS,
  isTransitionAllowed,
} from './cases/case-workflow.js';
import { CasesService } from './cases/cases.service.js';
import { InMemoryCasesRepository } from './cases/in-memory-cases.repository.js';
import { DepartmentsService } from './departments/departments.service.js';
import { InMemoryDepartmentsRepository } from './departments/in-memory-departments.repository.js';
import { InMemoryModerationRepository } from './moderation/in-memory-moderation.repository.js';
import { ModerationService } from './moderation/moderation.service.js';
import { InMemoryRoutingRepository } from './routing/in-memory-routing.repository.js';
import { RoutingService } from './routing/routing.service.js';

const ALL_STATUSES: ReportStatus[] = [
  'SUBMITTED',
  'TRIAGE',
  'UNDER_REVIEW',
  'ASSIGNED',
  'IN_PROGRESS',
  'NEEDS_INFORMATION',
  'ESCALATED',
  'RESOLVED',
  'REJECTED',
  'REOPENED',
];

describe('CivicSignal Phase 3 — Case Assignment, Status Workflow & Rollback', () => {
  let authRepo: InMemoryAuthRepository;
  let auditRepo: InMemoryAuditRepository;
  let deptRepo: InMemoryDepartmentsRepository;
  let casesRepo: InMemoryCasesRepository;
  let app: ReturnType<typeof createApp>;

  let deptRoadsId: string;
  let deptSanitationId: string;
  let categoryId: string;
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

    app = createApp({
      authService,
      staff: {
        roleLookup: deptRepo,
        auditService,
        departmentsService: new DepartmentsService(deptRepo, auditService),
        routingService: new RoutingService(routingRepo, auditService),
        casesService: new CasesService(casesRepo),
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
    const category = await deptRepo.createCategory({
      code: 'ROAD_INFRASTRUCTURE',
      name: 'Road & Infrastructure',
      description: 'Road repairs and hazards.',
      isActive: true,
    });
    deptRoadsId = roads.id;
    deptSanitationId = sanitation.id;
    categoryId = category.id;
  });

  function seedReport(overrides: Partial<(typeof casesRepo.reports)[number]> = {}) {
    const now = new Date();
    const id = overrides.id ?? crypto.randomUUID();
    const report = {
      id,
      publicReference: `CS-WF-${id.slice(0, 6).toUpperCase()}`,
      categoryId,
      categoryCode: 'ROAD_INFRASTRUCTURE',
      categoryName: 'Road & Infrastructure',
      title: 'Synthetic workflow test case',
      description: 'Fictional report created strictly for automated workflow testing.',
      observedAt: null,
      locationText: 'Sector 1 Main Road (fictional)',
      latitude: 12.9,
      longitude: 77.6,
      status: 'SUBMITTED' as ReportStatus,
      priority: 'NORMAL' as const,
      assignedDepartmentId: deptRoadsId as string | null,
      assignedDepartmentName: 'Public Works & Roads' as string | null,
      assignedReviewerId: null as string | null,
      assignedReviewerName: null as string | null,
      isFlagged: false,
      moderationStatus: 'APPROVED' as const,
      resolutionSummary: null as string | null,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    };
    casesRepo.reports.push(report);
    return report;
  }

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

  it('permits every documented allowed status transition and rejects every disallowed transition', async () => {
    const admin = await registerUser('wf.admin@example.com', 'Workflow Admin');
    await deptRepo.createRoleAssignment({
      userId: admin.userId,
      departmentId: null,
      role: 'ADMIN',
    });

    for (const from of ALL_STATUSES) {
      for (const to of ALL_STATUSES) {
        const report = seedReport({ status: from });
        const allowed = isTransitionAllowed(from, to);
        const res = await admin.agent
          .patch(`/api/v1/staff/reports/${report.id}/status`)
          .set('X-CSRF-Token', admin.csrfToken)
          .send({ status: to, note: 'Documented transition reason for test' });

        if (allowed) {
          expect(res.status, `Expected ${from} -> ${to} to succeed`).toBe(200);
          expect(res.body.data.report.status).toBe(to);
          expect(ALLOWED_STATUS_TRANSITIONS[from]).toContain(to);
        } else {
          expect(res.status, `Expected ${from} -> ${to} to fail`).toBe(400);
          expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
        }
      }
    }
  });

  it('enforces mandatory notes/reasons for resolution, rejection, escalation, needs info, and reopening', async () => {
    const admin = await registerUser('notes.admin@example.com', 'Notes Admin');
    await deptRepo.createRoleAssignment({
      userId: admin.userId,
      departmentId: null,
      role: 'ADMIN',
    });

    const cases: Array<{ from: ReportStatus; to: ReportStatus }> = [
      { from: 'IN_PROGRESS', to: 'RESOLVED' },
      { from: 'SUBMITTED', to: 'REJECTED' },
      { from: 'IN_PROGRESS', to: 'ESCALATED' },
      { from: 'TRIAGE', to: 'NEEDS_INFORMATION' },
      { from: 'RESOLVED', to: 'REOPENED' },
    ];

    for (const { from, to } of cases) {
      const report = seedReport({ status: from });

      const missing = await admin.agent
        .patch(`/api/v1/staff/reports/${report.id}/status`)
        .set('X-CSRF-Token', admin.csrfToken)
        .send({ status: to, note: '   ' })
        .expect(400);
      expect(missing.body.error.code).toBe('TRANSITION_NOTE_REQUIRED');

      const ok = await admin.agent
        .patch(`/api/v1/staff/reports/${report.id}/status`)
        .set('X-CSRF-Token', admin.csrfToken)
        .send({ status: to, note: `Valid explanation for moving to ${to}` })
        .expect(200);
      expect(ok.body.data.report.status).toBe(to);
      if (to === 'RESOLVED') {
        const detail = await admin.agent
          .get(`/api/v1/staff/reports/${report.id}`)
          .expect(200);
        expect(detail.body.data.report.resolutionSummary).toContain('RESOLVED');
      }
    }

    // Reviewer cannot reopen a RESOLVED case
    const reviewer = await registerUser('rev.reopen@example.com', 'Roads Reviewer');
    await deptRepo.createRoleAssignment({
      userId: reviewer.userId,
      departmentId: deptRoadsId,
      role: 'REVIEWER',
    });
    const resolvedReport = seedReport({ status: 'RESOLVED' });
    const deniedReopen = await reviewer.agent
      .patch(`/api/v1/staff/reports/${resolvedReport.id}/status`)
      .set('X-CSRF-Token', reviewer.csrfToken)
      .send({ status: 'REOPENED', note: 'Reviewer trying to reopen' })
      .expect(403);
    expect(deniedReopen.body.error.code).toBe('FORBIDDEN_STATUS_TRANSITION');
  });

  it('requires department assignment before moving status to ASSIGNED', async () => {
    const admin = await registerUser('unassigned.admin@example.com', 'Admin');
    await deptRepo.createRoleAssignment({
      userId: admin.userId,
      departmentId: null,
      role: 'ADMIN',
    });

    const unassigned = seedReport({
      status: 'UNDER_REVIEW',
      assignedDepartmentId: null,
      assignedDepartmentName: null,
    });

    const res = await admin.agent
      .patch(`/api/v1/staff/reports/${unassigned.id}/status`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ status: 'ASSIGNED' })
      .expect(400);
    expect(res.body.error.code).toBe('ASSIGNMENT_REQUIRED');
  });

  it('validates assignment eligibility, inactive reviewers, cross-department guards, and reassignment reasons', async () => {
    const admin = await registerUser('assign.admin@example.com', 'Assign Admin');
    const rev1 = await registerUser('rev1@example.com', 'Active Roads Reviewer 1');
    const rev2 = await registerUser('rev2@example.com', 'Active Roads Reviewer 2');
    const inactiveRev = await registerUser('rev.inactive@example.com', 'Inactive Reviewer');
    const sanRev = await registerUser('rev.san@example.com', 'Sanitation Reviewer');
    const citizen = await registerUser('just.citizen@example.com', 'Citizen');

    await deptRepo.createRoleAssignment({ userId: admin.userId, departmentId: null, role: 'ADMIN' });
    await deptRepo.createRoleAssignment({ userId: rev1.userId, departmentId: deptRoadsId, role: 'REVIEWER' });
    await deptRepo.createRoleAssignment({ userId: rev2.userId, departmentId: deptRoadsId, role: 'REVIEWER' });
    await deptRepo.createRoleAssignment({ userId: inactiveRev.userId, departmentId: deptRoadsId, role: 'REVIEWER' });
    await deptRepo.createRoleAssignment({ userId: sanRev.userId, departmentId: deptSanitationId, role: 'REVIEWER' });

    // Deactivate inactiveRev
    authRepo.users.find((u) => u.id === inactiveRev.userId)!.isActive = false;

    const report = seedReport({ status: 'UNDER_REVIEW' });

    // Eligible reviewers endpoint excludes inactive and other-dept users and hides emails
    const eligRes = await rev1.agent
      .get(`/api/v1/staff/reports/eligible-reviewers?departmentId=${deptRoadsId}`)
      .expect(200);
    const eligibleIds = eligRes.body.data.reviewers.map((r: { id: string }) => r.id);
    expect(eligibleIds).toContain(rev1.userId);
    expect(eligibleIds).toContain(rev2.userId);
    expect(eligibleIds).not.toContain(inactiveRev.userId);
    expect(eligibleIds).not.toContain(sanRev.userId);
    expect(eligRes.body.data.reviewers[0].email).toBeUndefined();

    // Reviewer cannot list eligible reviewers of another department
    await rev1.agent
      .get(`/api/v1/staff/reports/eligible-reviewers?departmentId=${deptSanitationId}`)
      .expect(403);

    // Rejects inactive staff member
    await admin.agent
      .patch(`/api/v1/staff/reports/${report.id}/assignment`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ departmentId: deptRoadsId, reviewerId: inactiveRev.userId })
      .expect(400)
      .expect((res) => expect(res.body.error.code).toBe('INELIGIBLE_REVIEWER'));

    // Rejects reviewer from wrong department
    await admin.agent
      .patch(`/api/v1/staff/reports/${report.id}/assignment`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ departmentId: deptRoadsId, reviewerId: sanRev.userId })
      .expect(400)
      .expect((res) => expect(res.body.error.code).toBe('INELIGIBLE_REVIEWER'));

    // Rejects citizen-only user
    await admin.agent
      .patch(`/api/v1/staff/reports/${report.id}/assignment`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ departmentId: deptRoadsId, reviewerId: citizen.userId })
      .expect(400)
      .expect((res) => expect(res.body.error.code).toBe('INELIGIBLE_REVIEWER'));

    // Initial assignment to rev1 succeeds
    await admin.agent
      .patch(`/api/v1/staff/reports/${report.id}/assignment`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ departmentId: deptRoadsId, reviewerId: rev1.userId })
      .expect(200);

    // Reassigning reviewer without reason fails
    await admin.agent
      .patch(`/api/v1/staff/reports/${report.id}/assignment`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ departmentId: deptRoadsId, reviewerId: rev2.userId })
      .expect(400)
      .expect((res) => expect(res.body.error.code).toBe('REASSIGNMENT_REASON_REQUIRED'));

    // Reassigning department without reason fails
    await admin.agent
      .patch(`/api/v1/staff/reports/${report.id}/assignment`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ departmentId: deptSanitationId, reviewerId: sanRev.userId })
      .expect(400)
      .expect((res) => expect(res.body.error.code).toBe('REASSIGNMENT_REASON_REQUIRED'));

    // Unauthorized cross-department assignment by reviewer is denied
    await rev1.agent
      .patch(`/api/v1/staff/reports/${report.id}/assignment`)
      .set('X-CSRF-Token', rev1.csrfToken)
      .send({
        departmentId: deptSanitationId,
        reviewerId: sanRev.userId,
        reason: 'Trying unauthorized transfer',
      })
      .expect(403);

    // Admin reassignment with reason succeeds and writes case event + audit log
    await admin.agent
      .patch(`/api/v1/staff/reports/${report.id}/assignment`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        departmentId: deptSanitationId,
        reviewerId: sanRev.userId,
        reason: 'Confirmed sanitation scope during field triage',
      })
      .expect(200);

    const detail = await admin.agent
      .get(`/api/v1/staff/reports/${report.id}`)
      .expect(200);
    const eventTypes = detail.body.data.report.events.map(
      (e: { eventType: string }) => e.eventType,
    );
    expect(eventTypes).toContain('ASSIGNED');
    expect(eventTypes).toContain('REASSIGNED');
    expect(detail.body.data.report.events[0].actorDisplayName).toBe('Assign Admin');
    expect(
      auditRepo.logs.some((l) => l.action === 'CASE_REASSIGNED' && l.resourceId === report.id),
    ).toBe(true);
  });

  it('keeps internal notes marked non-public and rolls back report updates when a transaction fails', async () => {
    const admin = await registerUser('tx.admin@example.com', 'Tx Admin');
    await deptRepo.createRoleAssignment({ userId: admin.userId, departmentId: null, role: 'ADMIN' });
    const report = seedReport({ status: 'IN_PROGRESS' });

    // Add internal note (default isPublic: false)
    const noteRes = await admin.agent
      .post(`/api/v1/staff/reports/${report.id}/notes`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ note: 'Internal coordination note — do not expose to citizen.' })
      .expect(201);
    expect(noteRes.body.data.event.isPublic).toBe(false);
    expect(noteRes.body.data.event.actorDisplayName).toBe('Tx Admin');

    const prevEventCount = casesRepo.events.length;
    const prevAuditCount = auditRepo.logs.length;

    // Simulate audit write failure inside transaction
    casesRepo.failNextAuditWrite = true;
    await admin.agent
      .patch(`/api/v1/staff/reports/${report.id}/status`)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ status: 'RESOLVED', note: 'Should roll back completely' })
      .expect(500);

    // Verify full rollback: report status, resolutionSummary, case_events, and audit_logs untouched
    const reloaded = await casesRepo.findReportById(report.id);
    expect(reloaded?.status).toBe('IN_PROGRESS');
    expect(reloaded?.resolutionSummary).toBeNull();
    expect(casesRepo.events.length).toBe(prevEventCount);
    expect(auditRepo.logs.length).toBe(prevAuditCount);
  });
});
