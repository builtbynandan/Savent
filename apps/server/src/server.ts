import { clearTimeout, setTimeout } from 'node:timers';

import { app } from './app.js';
import { env, isLocalDatabase } from './config/env.js';
import { checkDatabase, prisma } from './lib/prisma.js';
import { logger } from './lib/logger.js';

const local = isLocalDatabase(new URL(env.DATABASE_URL));
const database = local ? 'local' : 'remote';
logger.info('database_connecting', { database });

try {
  await checkDatabase();
  logger.info('database_connected', { database });

  const server = app.listen(env.PORT, () => {
    logger.info('server_started', { port: env.PORT });
  });

  function shutdown(signal: string) {
    logger.info('shutdown_started', { signal });
    server.close((error) => {
      if (error) process.exitCode = 1;
      void disconnect();
    });
  }

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
} catch {
  logger.error('database_connection_failed', {
    database,
    guidance: local
      ? 'Start PostgreSQL (npm run db:up for local Docker development) and check DATABASE_URL.'
      : 'Check DATABASE_URL, the network and TLS settings. If using Supabase, verify the project is active and the Session pooler credentials are correct.',
  });
  process.exitCode = 1;
  await disconnect();
}

async function disconnect() {
  const deadline = setTimeout(() => process.exit(1), 5_000).unref();
  try {
    await prisma.$disconnect();
  } catch {
    logger.error('database_disconnect_failed');
    process.exitCode = 1;
  } finally {
    clearTimeout(deadline);
  }
}
