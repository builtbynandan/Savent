import { config } from 'dotenv';
import { z } from 'zod';

config({ override: false });

function isPostgresUrl(value: string) {
  const url = URL.parse(value);
  return !!url?.hostname && ['postgresql:', 'postgres:'].includes(url.protocol);
}

export function isLocalDatabase(url: URL) {
  return ['localhost', '127.0.0.1', '[::1]', 'database'].includes(url.hostname);
}

const environmentSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().max(65_535).default(3000),
  CLIENT_URL: z.url().default('http://localhost:5173'),
  DATABASE_URL: z.string().refine(isPostgresUrl, 'Expected a PostgreSQL URL'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).optional(),
  METRICS_TOKEN: z.string().min(24).optional(),
  RELEASE_SHA: z.string().trim().min(1).max(128).default('development'),
  SESSION_COOKIE_SECURE: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

const testing = process.env.NODE_ENV === 'test';
const testUrl = URL.parse(process.env.TEST_DATABASE_URL ?? '');
if (
  testing &&
  (!testUrl ||
    !['127.0.0.1', '[::1]'].includes(testUrl.hostname) ||
    testUrl.pathname !== '/savent_test' ||
    [...testUrl.searchParams.keys()].some((key) => key !== 'schema'))
) {
  throw new Error(
    'TEST_DATABASE_URL must point to a dedicated savent_test database on 127.0.0.1 or [::1]. For the bundled local test database, run npm run test:setup.',
  );
}

const result = environmentSchema.safeParse({
  ...process.env,
  DATABASE_URL: testing
    ? process.env.TEST_DATABASE_URL
    : process.env.DATABASE_URL,
});

if (!result.success) {
  throw new Error(
    `Invalid environment configuration:\n${z.prettifyError(result.error)}`,
  );
}

export const env = {
  ...result.data,
  LOG_LEVEL:
    result.data.LOG_LEVEL ??
    (result.data.NODE_ENV === 'test' ? ('silent' as const) : ('info' as const)),
  SESSION_COOKIE_SECURE:
    result.data.SESSION_COOKIE_SECURE ?? result.data.NODE_ENV === 'production',
};
