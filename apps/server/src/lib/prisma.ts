import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../generated/prisma/client.js';
import { env } from '../config/env.js';

const url = new URL(env.DATABASE_URL);
const adapter = new PrismaPg(
  {
    connectionString: env.DATABASE_URL,
    connectionTimeoutMillis: 5_000,
    max: 5,
  },
  { schema: url.searchParams.get('schema') ?? 'public' },
);

export const prisma = new PrismaClient({
  adapter,
});

export async function checkDatabase() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error('Database check timed out')),
          8_000,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
import { clearTimeout, setTimeout } from 'node:timers';
