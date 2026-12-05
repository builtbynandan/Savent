# Hosted PostgreSQL development

Savent's Express API uses Prisma 7 and `node-postgres` to connect to PostgreSQL.
It uses the same application-managed sessions, authorization and migrations with
Supabase or Docker. The browser talks to Express. It receives neither database
credentials nor a Supabase key.

## Prepare the Supabase project

1. Open the existing development project. Wait until it is active. If paused,
   resume it in the dashboard and wait for the database to be available.
2. In **Project Settings → Data API**, confirm **Enable Data API** is off. Keep
   automatic grants off and do not add the `savent` schema to exposed schemas.
   GitHub integration is optional and unnecessary for this workflow.
3. Open **Connect → Session pooler** and copy the hostname shown for this
   project. Use port `5432`. Session mode supports persistent connections and
   IPv4 environments. Both Prisma queries and migrations can use it. Each API
   process uses up to five connections. Keep that limit in mind when running
   several processes on a small project. An IPv6-capable host can use the direct
   connection instead.

See [Supabase connection methods](https://supabase.com/docs/guides/database/connecting-to-postgres)
and [Data API security](https://supabase.com/docs/guides/api/securing-your-api).

## Create dedicated database roles

In the project's **SQL Editor → New query**, run this once as `postgres` against
the fresh development database. It prepares a schema and two login roles.
Prisma will create the tables. If a role or the schema already exists, inspect
its ownership and grants before proceeding.

```sql
begin;
create role savent_migrator login nosuperuser nocreatedb nocreaterole nobypassrls;
create role savent_app login nosuperuser nocreatedb nocreaterole nobypassrls;
grant savent_migrator to postgres;
create schema savent authorization savent_migrator;
revoke all on schema savent from public, anon, authenticated, service_role;
grant connect on database postgres to savent_migrator, savent_app;
grant usage on schema savent to savent_app;
commit;
```

Set two distinct generated passwords using `psql`'s interactive `\password`
command. This avoids pasting plaintext passwords into SQL Editor history or
passing them on a shell command line. The first prompt uses the project database
password you already generated. Replace the hostname, project reference and
certificate path using your own Connect panel and **Database Settings**. Store
the passwords in your password manager.

```bash
psql 'host=POOLER_HOST port=5432 dbname=postgres user=postgres.PROJECT_REF sslmode=verify-full sslrootcert=/absolute/path/to/supabase-ca.cer' -W
```

If `psql` is unavailable and Docker is already installed, use its PostgreSQL
client for this one-time administration step. This starts only the client:

```bash
docker run --rm -it -v /absolute/path/to/supabase-ca.cer:/tmp/supabase-ca.cer:ro \
  postgres:17-alpine psql 'host=POOLER_HOST port=5432 dbname=postgres user=postgres.PROJECT_REF sslmode=verify-full sslrootcert=/tmp/supabase-ca.cer' -W
```

```text
\password savent_migrator
\password savent_app
\q
```

See [Supabase psql and certificate setup](https://supabase.com/docs/guides/database/psql).

## Configure Prisma and apply the schema

Run `npm run setup:env` once after installing dependencies. Edit the ignored
`apps/server/.env` in your local editor and replace `DATABASE_URL`. Add
`MIGRATION_DATABASE_URL` on its own line. Use the exact hostname from **Connect**
and the project reference from the same connection string. Percent-encode the
password portion only, including reserved characters such as `@`, `#`, `%`, `/`,
and `:`. Keep both values out of source control and frontend variables.
On macOS or Linux, run `chmod 600 apps/server/.env` if the file predates this
setup script and has broader permissions.

```dotenv
DATABASE_URL="postgresql://savent_app.PROJECT_REF:APP_PASSWORD_ENCODED@POOLER_HOST:5432/postgres?schema=savent&sslmode=verify-full"
MIGRATION_DATABASE_URL="postgresql://savent_migrator.PROJECT_REF:MIGRATOR_PASSWORD_ENCODED@POOLER_HOST:5432/postgres?schema=savent&sslmode=require&sslaccept=strict"
```

The server uses `DATABASE_URL`. Prisma's CLI uses `MIGRATION_DATABASE_URL` when
set, otherwise `DATABASE_URL`. There is no `directUrl` schema field in Prisma 7.
Shell variables override the workspace `.env`, so clear stale exports before
switching targets. If the pooler certificate is not trusted, use the CA from
the dashboard. Append `sslrootcert` with a URL-encoded absolute path for the
runtime driver and `sslcert` for Prisma Migrate. Keep certificate verification
enabled. See [Prisma 7 configuration](https://www.prisma.io/docs/orm/v7/reference/prisma-config-reference)
and [Prisma PostgreSQL TLS options](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql).

Confirm both URLs use the intended development project and `schema=savent`.
Run `npm run db:migrate:status` first. Pending migrations are expected on the
fresh schema. If it reports an unexpected history or a different host, stop.
Then run:

```bash
npm run db:migrate:deploy
npm run db:migrate:status
```

### macOS Prisma certificate error

If the native Prisma engine returns `P1011` even though the Supabase CA and
connection have been verified, start Docker and use the existing Linux
migration image from the repository root:

```bash
npm run db:migrate:linux -- status
# Once status confirms the intended target and expected pending migrations:
npm run db:migrate:linux -- deploy
npm run db:migrate:linux -- status
```

The command requires matching Supabase Session pooler targets in the ignored
`apps/server/.env`, with `sslcert` on the migration URL. It builds the pinned
Prisma engine in the same image used for release migrations, mounts the CA
read-only, and passes only the migration URL over standard input. TLS
verification stays enabled. Everyday hosted startup still uses `npm run dev`.

### Grant runtime access

Back in the project's SQL Editor, grant the runtime role only the permissions
needed by Savent and its demo seed. Apply grants for new application tables
explicitly in future releases.

```sql
begin;
grant select, insert on savent.users to savent_app;
grant select, insert, delete on savent.sessions to savent_app;
grant select, insert, update on savent.accounts, savent.categories to savent_app;
grant select, insert, update, delete on savent.transactions, savent.budgets to savent_app;
commit;
```

The app role has no schema creation privileges and no access to
`savent._prisma_migrations`. The private schema and grants protect the SQL
boundary in addition to the disabled Data API. Inside Express, queries still
scope records to the authenticated user. Supabase Auth policies would require
a different identity mechanism. These instructions leave automatic RLS off.

Verify tables and grants in SQL Editor without reading customer records:

```sql
select table_name from information_schema.tables
where table_schema = 'savent' order by table_name;

select has_schema_privilege('savent_app', 'savent', 'CREATE') as runtime_can_create,
       has_table_privilege('savent_app', 'savent._prisma_migrations', 'SELECT') as runtime_can_read_migrations,
       has_schema_privilege('anon', 'savent', 'USAGE') as anon_has_schema_access,
       has_schema_privilege('authenticated', 'savent', 'USAGE') as api_user_has_schema_access,
       has_schema_privilege('service_role', 'savent', 'USAGE') as service_role_has_schema_access;
```

Expect six application tables and `_prisma_migrations`, and `false` for each
privilege check. Seed the synthetic workspace and start the app:

```bash
npm run db:seed
npm run dev
```

Leave it running and check `/api/health/ready` on port `3000`, then sign in at
`http://localhost:5173` with the demo credentials in the README. The seed is
atomic and skips an existing demo user. Subsequent online sessions only need
`npm run dev`. Use the isolated local test database described in the README for
automated tests.

## Switch to local PostgreSQL

Stop `npm run dev`. Keep hosted credentials in your password manager and replace
`DATABASE_URL` in `apps/server/.env` with the local value below. Remove or comment
out `MIGRATION_DATABASE_URL`. If either variable was exported, run
`unset DATABASE_URL MIGRATION_DATABASE_URL` in the terminal first.

```dotenv
DATABASE_URL="postgresql://savent:savent@localhost:5432/savent?schema=public"
```

```bash
npm run db:up
npm run db:migrate:deploy
npm run dev
```

Run `npm run db:seed` once if the local database does not have the demo account.
To switch back, stop the API, restore both hosted URLs in the same file, and
restart with `npm run dev`. The databases have independent data. Savent always
uses the selected URL and does not fail over to the other database.

## Troubleshoot

- `database_connecting` and `database_connected` appear in the server terminal
  before it begins listening. If startup fails, check the selected environment,
  network access, role credentials, TLS, and project availability. Retry once
  the hosted project has resumed or local PostgreSQL is healthy.
- A `503 DATABASE_UNAVAILABLE` on sign-in indicates a database outage, and the
  readiness endpoint also reports `503` when its database check fails.
- If readiness is green but queries report missing tables, check that both URLs
  select the same schema, migrate it, and verify the role grants.
- Keep hosted development, local tests, and any future production database
  separate. Use the [production runbook](deployment.md) for release migrations.
