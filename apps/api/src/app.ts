import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import type { AuthService } from './modules/auth/auth.service.js';
import {
  EmptyCitizenDashboardRepository,
  SyntheticDemoDashboardRepository,
} from './modules/citizen/dashboard.repository.js';
import { createCitizenRouter } from './modules/citizen/dashboard.routes.js';
import { CitizenDashboardService } from './modules/citizen/dashboard.service.js';
import { createNotificationsRouter } from './modules/notifications/notifications.routes.js';
import type { NotificationsService } from './modules/notifications/notifications.service.js';
import {
  createEvidenceAccessRouter,
  createReportsRouter,
} from './modules/reports/reports.routes.js';
import type { ReportsService } from './modules/reports/reports.service.js';
import { createTrackingRouter } from './modules/tracking/tracking.routes.js';
import type { TrackingService } from './modules/tracking/tracking.service.js';

export interface AppDependencies {
  authService: AuthService;
  dashboardService?: CitizenDashboardService;
  reportsService?: ReportsService;
  trackingService?: TrackingService;
  notificationsService?: NotificationsService;
}

export function createApp({
  authService,
  dashboardService,
  reportsService,
  trackingService,
  notificationsService,
}: AppDependencies): Express {
  const app = express();

  const resolvedDashboardService =
    dashboardService ??
    new CitizenDashboardService(
      env.enableDemoDashboardData
        ? new SyntheticDemoDashboardRepository()
        : new EmptyCitizenDashboardRepository(),
    );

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
  app.use(express.json({ limit: '64kb' }));
  app.use(cookieParser());

  // Health endpoint
  app.get('/api/v1/health', (_req, res) => {
    res.status(200).json({ data: { status: 'ok', service: 'civicsignal-api' } });
  });

  // Citizen Authentication module
  app.use('/api/v1/auth', createAuthRouter(authService));

  // Citizen Dashboard module (protected by authenticated session)
  app.use('/api/v1/citizen', createCitizenRouter(authService, resolvedDashboardService));

  // Citizen Issue Reporting & Authorized Evidence Access (never statically exposed)
  if (reportsService) {
    app.use('/api/v1/reports', createReportsRouter(authService, reportsService));
    app.use('/api/v1/evidence', createEvidenceAccessRouter(authService, reportsService));
  }

  // Complaint Tracking (authenticated owner tracking + hashed-token public lookup)
  if (trackingService) {
    app.use('/api/v1/tracking', createTrackingRouter(authService, trackingService));
  }

  // Citizen In-App Notifications (strictly owner-scoped)
  if (notificationsService) {
    app.use(
      '/api/v1/notifications',
      createNotificationsRouter(authService, notificationsService),
    );
  }

  // Error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
