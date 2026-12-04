import { constants } from 'node:fs';
import { access, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const examplePath = new URL('../apps/server/.env.example', import.meta.url);
const environmentPath = new URL('../apps/server/.env', import.meta.url);

try {
  await access(environmentPath, constants.F_OK);
  console.log('Using the existing apps/server/.env file.');
} catch {
  await writeFile(environmentPath, await readFile(examplePath), {
    flag: 'wx',
    mode: 0o600,
  });
  console.log('Created apps/server/.env from .env.example.');
}

if (process.argv.includes('--local')) {
  process.loadEnvFile(fileURLToPath(environmentPath));
  const url = URL.parse(process.env.DATABASE_URL ?? '');
  if (
    !url ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.port !== '5432' ||
    url.pathname !== '/savent' ||
    url.searchParams.has('host') ||
    process.env.MIGRATION_DATABASE_URL
  ) {
    console.error(
      'npm run setup requires the local Docker DATABASE_URL and no MIGRATION_DATABASE_URL. See the README for hosted setup.',
    );
    process.exitCode = 1;
  }
}
