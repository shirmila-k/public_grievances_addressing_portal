import { createApp } from './app.js';
import { env } from './config/env.js';
import { defaultEmailService } from './lib/email.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/prisma.js';
import { PrismaAnalyticsRepository } from './modules/analytics/analytics.repository.js';
import { AnalyticsService } from './modules/analytics/analytics.service.js';
import { PrismaAuditRepository } from './modules/audit/audit.repository.js';
import { AuditService } from './modules/audit/audit.service.js';
import { PrismaAuthRepository } from './modules/auth/auth.repository.js';
import { AuthService } from './modules/auth/auth.service.js';
import { PrismaCasesRepository } from './modules/cases/cases.repository.js';
import { CasesService } from './modules/cases/cases.service.js';
import { PrismaDepartmentsRepository } from './modules/departments/departments.repository.js';
import { DepartmentsService } from './modules/departments/departments.service.js';
import { PrismaModerationRepository } from './modules/moderation/moderation.repository.js';
import { ModerationService } from './modules/moderation/moderation.service.js';
import { PrismaRoutingRepository } from './modules/routing/routing.repository.js';
import { RoutingService } from './modules/routing/routing.service.js';

if (!env.DATABASE_URL) {
  logger.error(
    'Missing DATABASE_URL. Configure PostgreSQL credentials in apps/api/.env before starting the server.',
  );
  process.exit(1);
}

const authRepository = new PrismaAuthRepository(prisma);
const authService = new AuthService(authRepository, defaultEmailService);

const auditRepository = new PrismaAuditRepository(prisma);
const auditService = new AuditService(auditRepository);

const departmentsRepository = new PrismaDepartmentsRepository(prisma);
const departmentsService = new DepartmentsService(departmentsRepository, auditService);

const routingRepository = new PrismaRoutingRepository(prisma);
const routingService = new RoutingService(routingRepository, auditService);

const casesRepository = new PrismaCasesRepository(prisma);
const casesService = new CasesService(casesRepository, { auditService });

const moderationRepository = new PrismaModerationRepository(prisma);
const moderationService = new ModerationService(moderationRepository);

const analyticsRepository = new PrismaAnalyticsRepository(prisma);
const analyticsService = new AnalyticsService(analyticsRepository);

const app = createApp({
  authService,
  staff: {
    roleLookup: departmentsRepository,
    auditService,
    departmentsService,
    routingService,
    casesService,
    moderationService,
    analyticsService,
  },
});

const server = app.listen(env.PORT, () => {
  logger.info('CivicSignal API started', { port: env.PORT, env: env.NODE_ENV });
});

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
