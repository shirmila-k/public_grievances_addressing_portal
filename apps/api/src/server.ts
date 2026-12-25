import { createApp } from './app.js';
import { env } from './config/env.js';
import { defaultEmailService } from './lib/email.js';
import { prisma } from './lib/prisma.js';
import { LocalPrivateStorage } from './lib/storage.js';
import { PrismaAuthRepository } from './modules/auth/auth.repository.js';
import { AuthService } from './modules/auth/auth.service.js';
import { PrismaReportsRepository } from './modules/reports/reports.repository.js';
import { ReportsService } from './modules/reports/reports.service.js';

if (!env.DATABASE_URL) {
  console.error(
    'Missing DATABASE_URL. Configure PostgreSQL credentials in apps/api/.env before starting the server.',
  );
  process.exit(1);
}

const authRepository = new PrismaAuthRepository(prisma);
const authService = new AuthService(authRepository, defaultEmailService);

const privateStorage = new LocalPrivateStorage(env.PRIVATE_STORAGE_DIR);
const reportsRepository = new PrismaReportsRepository(prisma);
const reportsService = new ReportsService(reportsRepository, privateStorage);

const app = createApp({ authService, reportsService });

const server = app.listen(env.PORT, () => {
  console.info(`CivicSignal API listening on http://localhost:${env.PORT}`);
});

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
