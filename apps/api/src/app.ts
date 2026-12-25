import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import type { AuthService } from './modules/auth/auth.service.js';

export interface AppDependencies {
  authService: AuthService;
}

export function createApp({ authService }: AppDependencies): Express {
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

  // Citizen Authentication module
  app.use('/api/v1/auth', createAuthRouter(authService));

  // Error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
