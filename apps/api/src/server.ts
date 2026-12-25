import { createApp } from './app.js';
import { env } from './config/env.js';
import { defaultEmailService } from './lib/email.js';
import { prisma } from './lib/prisma.js';
import { PrismaAuthRepository } from './modules/auth/auth.repository.js';
import { AuthService } from './modules/auth/auth.service.js';

if (!env.DATABASE_URL) {
  console.error(
    'Missing DATABASE_URL. Configure PostgreSQL credentials in apps/api/.env before starting the server.',
  );
  process.exit(1);
}

const authRepository = new PrismaAuthRepository(prisma);
const authService = new AuthService(authRepository, defaultEmailService);
const app = createApp({ authService });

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
