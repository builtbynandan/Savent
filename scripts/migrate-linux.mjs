import { spawnSync } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const serverDir = resolve(root, 'apps/server');
const image = 'savent-migration:local';
const containerCertificate = '/run/savent-ca.pem';
const action = process.argv[2];

async function main() {
  if (!['status', 'deploy'].includes(action) || process.argv.length !== 3) {
    throw new Error('Usage: npm run db:migrate:linux -- status|deploy');
  }
  if (process.env.DATABASE_URL || process.env.MIGRATION_DATABASE_URL) {
    throw new Error(
      'Clear shell database overrides before using apps/server/.env.',
    );
  }

  const settings = parseEnv(await readFile(resolve(serverDir, '.env'), 'utf8'));
  const runtime = URL.parse(settings.DATABASE_URL ?? '');
  const migration = URL.parse(settings.MIGRATION_DATABASE_URL ?? '');
  if (
    !runtime ||
    !migration ||
    migration.protocol !== 'postgresql:' ||
    !migration.hostname.endsWith('.pooler.supabase.com') ||
    migration.host !== runtime.host ||
    (migration.port && migration.port !== '5432') ||
    migration.pathname !== '/postgres' ||
    runtime.pathname !== '/postgres' ||
    migration.searchParams.get('schema') !== 'savent' ||
    runtime.searchParams.get('schema') !== 'savent' ||
    !migration.username.startsWith('savent_migrator.') ||
    runtime.username !==
      migration.username.replace(/^savent_migrator\./, 'savent_app.') ||
    !migration.password
  ) {
    throw new Error(
      'Expected matching Savent runtime and migration URLs for a Supabase Session pooler and the private savent schema.',
    );
  }
  const password = decodeURIComponent(migration.password);

  // Only documented connection parameters are copied into the container.
  const ca = migration.searchParams.get('sslcert');
  if (!ca)
    throw new Error(
      'Set sslcert to the Supabase CA path in MIGRATION_DATABASE_URL.',
    );
  const certificate = resolve(serverDir, ca);
  if (
    !(await stat(certificate).catch(() => null))?.isFile() ||
    certificate.includes(',')
  ) {
    throw new Error(
      'The configured Supabase CA must be a readable file with no comma in its path.',
    );
  }
  migration.search = '';
  migration.searchParams.set('schema', 'savent');
  migration.searchParams.set('sslmode', 'require');
  migration.searchParams.set('sslaccept', 'strict');
  migration.searchParams.set('sslcert', containerCertificate);

  const build = spawnSync(
    'docker',
    [
      'build',
      '--target',
      'migration',
      '-f',
      'apps/server/Dockerfile',
      '-t',
      image,
      '.',
    ],
    { cwd: root, stdio: 'inherit' },
  );
  if (build.status !== 0)
    throw new Error(
      'Building the migration image failed. Check that Docker is running.',
    );

  // Pass the URL over stdin, so it is absent from argv, Docker config and layers.
  const entrypoint = `const fs = require('node:fs');
    const { spawnSync } = require('node:child_process');
    const result = spawnSync('npm', ['run', 'db:migrate:' + process.argv[1]], {
      env: { ...process.env, MIGRATION_DATABASE_URL: fs.readFileSync(0, 'utf8') },
      stdio: ['ignore', 'inherit', 'inherit'],
    });
    process.exitCode = result.status ?? 1;`;
  const result = spawnSync(
    'docker',
    [
      'run',
      '--rm',
      '-i',
      '--mount',
      `type=bind,source=${certificate},target=${containerCertificate},readonly`,
      image,
      'node',
      '-e',
      entrypoint,
      action,
    ],
    {
      cwd: root,
      encoding: 'utf8',
      input: migration.href,
    },
  );
  for (const [stream, output] of [
    [process.stdout, result.stdout],
    [process.stderr, result.stderr],
  ]) {
    if (output)
      stream.write(
        output
          .replaceAll(migration.password, '[redacted]')
          .replaceAll(password, '[redacted]')
          .replace(/postgres(?:ql)?:\/\/\S+/g, '[redacted]'),
      );
  }
  if (result.error) throw new Error('The migration container could not run.');
  process.exitCode = result.status ?? 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
