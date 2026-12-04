import { spawnSync } from 'node:child_process';
import { appendFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const envFile = new URL('../apps/server/.env', import.meta.url);
const testUrl =
  'postgresql://savent:savent@127.0.0.1:55432/savent_test?schema=public';
const contents = await readFile(envFile, 'utf8');
const savedUrl = parseEnv(contents).TEST_DATABASE_URL;

for (const [source, url] of [
  ['apps/server/.env', savedUrl],
  ['your shell environment', process.env.TEST_DATABASE_URL],
]) {
  if (url !== undefined && url !== testUrl) {
    console.error(
      `TEST_DATABASE_URL in ${source} differs from the bundled test database. Remove that setting and retry to use the bundled database, or keep it for a custom isolated test database.`,
    );
    process.exit(1);
  }
}

const npm = process.env.npm_execpath;
if (!npm) throw new Error('Run this script with npm run test:setup.');

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { cwd: root, env, stdio: 'inherit' });
  if (result.error || result.status !== 0) {
    console.error(`Test database setup failed during ${args.join(' ')}.`);
    process.exit(result.status || 1);
  }
}

run('docker', [
  'compose',
  '-f',
  'docker-compose.yml',
  'up',
  '-d',
  '--wait',
  'test-database',
]);

// Pin both Prisma's migration target and the seed's runtime target before dotenv loads.
const testEnv = {
  ...process.env,
  NODE_ENV: 'test',
  DATABASE_URL: testUrl,
  MIGRATION_DATABASE_URL: testUrl,
  TEST_DATABASE_URL: testUrl,
};
run(process.execPath, [npm, 'run', 'db:migrate:deploy'], testEnv);
run(process.execPath, [npm, 'run', 'db:seed'], testEnv);

if (savedUrl === undefined) {
  const newline = contents.includes('\r\n') ? '\r\n' : '\n';
  const prefix = contents && !contents.endsWith('\n') ? newline : '';
  await appendFile(envFile, `${prefix}TEST_DATABASE_URL=${testUrl}${newline}`);
  console.log('Saved TEST_DATABASE_URL in apps/server/.env.');
}

console.log('The isolated test database is ready. Run npm run check.');
