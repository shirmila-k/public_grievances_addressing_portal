import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express, Router } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { createAuthenticateMiddleware } from './middleware/authenticate.js';
import {
  createRequireStaffMiddleware,
  type StaffAuthenticatedRequest,
  type StaffRoleLookup,
} from './middleware/authorize.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { staffApiLimiter } from './middleware/rate-limit.js';
import { createAdminAnalyticsRouter } from './modules/analytics/analytics.routes.js';
import type { AnalyticsService } from './modules/analytics/analytics.service.js';
import { createAdminAuditRouter } from './modules/audit/audit.routes.js';
import type { AuditService } from './modules/audit/audit.service.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import type { AuthService } from './modules/auth/auth.service.js';
import {
  createCasesRouter,
  createStaffDashboardRouter,
} from './modules/cases/cases.routes.js';
import type { CasesService } from './modules/cases/cases.service.js';
import {
  createAdminDepartmentsRouter,
  createStaffReferenceRouter,
} from './modules/departments/departments.routes.js';
import type { DepartmentsService } from './modules/departments/departments.service.js';
import { createModerationRouter } from './modules/moderation/moderation.routes.js';
import type { ModerationService } from './modules/moderation/moderation.service.js';
import { createAdminRoutingRouter } from './modules/routing/routing.routes.js';
import type { RoutingService } from './modules/routing/routing.service.js';

export interface StaffModuleDependencies {
  roleLookup: StaffRoleLookup;
  auditService: AuditService;
  departmentsService: DepartmentsService;
  routingService: RoutingService;
  casesService: CasesService;
  moderationService: ModerationService;
  analyticsService: AnalyticsService;
}

export interface AppDependencies {
  authService: AuthService;
  staff?: StaffModuleDependencies;
}

export function createApp({ authService, staff }: AppDependencies): Express {
  const app = express();

  // Basic security headers
  app.use(helmet());

  // Strict CORS allowlist supporting credentialed HttpOnly cookies
  app.use(
    cors({
      origin: env.WEB_ORIGIN,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    }),
  );

  // Small JSON body limit to mitigate oversized payload abuse
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());

  // Health endpoint
  app.get('/api/v1/health', (_req, res) => {
    res.status(200).json({ data: { status: 'ok', service: 'civicsignal-api' } });
  });

  // Shared Authentication module (existing citizen & staff cookie session auth)
  app.use('/api/v1/auth', createAuthRouter(authService));

  // Developer B: Staff Operations, Moderation & Governance modules
  if (staff) {
    const authenticate = createAuthenticateMiddleware(authService);
    const requireStaff = createRequireStaffMiddleware(staff.roleLookup);

    const staffGuardRouter = Router();
    staffGuardRouter.use(staffApiLimiter, authenticate, requireStaff);

    // Authenticated staff identity & active department-role scope
    app.get(
      '/api/v1/staff/me',
      staffApiLimiter,
      authenticate,
      requireStaff,
      (req: StaffAuthenticatedRequest, res) => {
        res.status(200).json({
          data: {
            user: req.user,
            staff: req.staff,
          },
        });
      },
    );

    app.use('/api/v1/staff', staffGuardRouter, createStaffReferenceRouter(staff.departmentsService));
    app.use('/api/v1/staff/dashboard', staffGuardRouter, createStaffDashboardRouter(staff.casesService));
    app.use('/api/v1/staff/reports', staffGuardRouter, createCasesRouter(staff.casesService));
    app.use('/api/v1/moderation', staffGuardRouter, createModerationRouter(staff.moderationService));
    app.use('/api/v1/admin', staffGuardRouter, createAdminDepartmentsRouter(staff.departmentsService));
    app.use('/api/v1/admin/routing-rules', staffGuardRouter, createAdminRoutingRouter(staff.routingService));
    app.use('/api/v1/admin/audit-logs', staffGuardRouter, createAdminAuditRouter(staff.auditService));
    app.use('/api/v1/admin/analytics', staffGuardRouter, createAdminAnalyticsRouter(staff.analyticsService));
  }

  // Error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
