import { createApp } from './app.js';
import { env } from './config/env.js';
import { defaultEmailService } from './lib/email.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/prisma.js';
import { LocalPrivateStorage } from './lib/storage.js';
import { PrismaAuthRepository } from './modules/auth/auth.repository.js';
import { AuthService } from './modules/auth/auth.service.js';
import { LiveCitizenDashboardRepository } from './modules/citizen/dashboard.repository.js';
import { CitizenDashboardService } from './modules/citizen/dashboard.service.js';
import { PrismaNotificationsRepository } from './modules/notifications/notifications.repository.js';
import { NotificationsService } from './modules/notifications/notifications.service.js';
import { PrismaAuditRepository } from './modules/privacy/audit.repository.js';
import { PrismaReportsRepository } from './modules/reports/reports.repository.js';
import { ReportsService } from './modules/reports/reports.service.js';
import { PrismaTrackingRepository } from './modules/tracking/tracking.repository.js';
import { TrackingService } from './modules/tracking/tracking.service.js';

if (!env.DATABASE_URL) {
  logger.error(
    'Missing DATABASE_URL. Configure PostgreSQL credentials in apps/api/.env before starting the server.',
  );
  process.exit(1);
}

const authRepository = new PrismaAuthRepository(prisma);
const authService = new AuthService(authRepository, defaultEmailService);

const auditRepository = new PrismaAuditRepository(prisma);
const privateStorage = new LocalPrivateStorage(env.PRIVATE_STORAGE_DIR);
const reportsRepository = new PrismaReportsRepository(prisma);
const trackingRepository = new PrismaTrackingRepository(prisma);
const trackingService = new TrackingService(reportsRepository, trackingRepository);
const notificationsRepository = new PrismaNotificationsRepository(prisma);
const notificationsService = new NotificationsService(notificationsRepository);
const dashboardRepository = new LiveCitizenDashboardRepository(
  reportsRepository,
  notificationsRepository,
);
const dashboardService = new CitizenDashboardService(dashboardRepository);
const reportsService = new ReportsService(
  reportsRepository,
  privateStorage,
  auditRepository,
  trackingService,
  notificationsService,
);

const app = createApp({
  authService,
  dashboardService,
  reportsService,
  trackingService,
  notificationsService,
});

const server = app.listen(env.PORT, () => {
  logger.info(`CivicSignal API listening on http://localhost:${env.PORT}`);
});

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
