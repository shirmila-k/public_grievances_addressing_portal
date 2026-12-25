import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: z.string().optional(),
  DIRECT_URL: z.string().optional(),
  SESSION_COOKIE_NAME: z.string().min(1).default('cs_session'),
  CSRF_COOKIE_NAME: z.string().min(1).default('cs_csrf'),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
  ENABLE_DEMO_DASHBOARD_DATA: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const data = parsed.data;

export const env = {
  ...data,
  cookieSecure: data.COOKIE_SECURE ?? data.NODE_ENV === 'production',
  enableDemoDashboardData:
    data.NODE_ENV !== 'production' && (data.ENABLE_DEMO_DASHBOARD_DATA ?? true),
  isProduction: data.NODE_ENV === 'production',
  isTest: data.NODE_ENV === 'test',
};
