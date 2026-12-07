# Savent

Savent is a personal finance tracker for people who want to record income,
expenses and transfers, set monthly budgets and understand where their money
goes. It includes a seeded demo workspace covering six months.

- Manage accounts and categories, with archiving that preserves history.
- Search, filter and edit transactions, including transfers between accounts.
- Track spending against category budgets and view monthly and six-month reports.
- Start from the Overview’s guidance when a reporting month has no activity or budgets.

![Savent overview showing August 2026 balances, spending and category budgets from the synthetic demo workspace](docs/demo-overview.jpeg)

## Architecture

Savent is an npm workspaces monorepo. A React and Vite client talks to a
TypeScript REST API built with Express on Node.js 24. The API uses Prisma to
read and write PostgreSQL.

```text
React client ── session cookie + JSON ──> Express API ── Prisma ──> PostgreSQL
      │                                      │
      └───────── shared Zod contracts ────────┘
```

The API validates requests and scopes financial queries to the signed-in user.
Passwords use scrypt, sessions use HTTP-only cookies, and the database stores
only hashed session tokens. Money is stored and aggregated as decimals. The
browser connects to Express whether PostgreSQL is hosted on Supabase or
running in local Docker.

| Path                                            | Purpose                                                               |
| ----------------------------------------------- | --------------------------------------------------------------------- |
| `apps/client`                                   | React UI, API client, and component tests                             |
| `apps/server`                                   | Express feature modules, Prisma migrations, and API integration tests |
| `packages/contracts`                            | Shared Zod schemas, TypeScript types, and contract tests              |
| `scripts`                                       | Local environment, test database, and migration tooling               |
| `docs`                                          | Architecture, hosted PostgreSQL, and deployment guides                |
| `.github/workflows`                             | CI validation and container publishing                                |
| `docker-compose.yml` / `compose.production.yml` | Local databases and production topology                               |

See the [architecture guide](docs/architecture.md) for request flow and design
decisions.

## Get started

Use Git, Node.js 24 and npm. Docker is needed for the offline database, API
integration tests, and the optional Linux migration workflow.

```bash
git clone https://github.com/builtbynandan/Savent.git
cd Savent
nvm use # if using nvm
```

**Hosted PostgreSQL.** Run `npm ci` and `npm run setup:env`, then follow the
[Supabase setup guide](docs/hosted-postgres.md). It explains the Session pooler,
separate runtime and migration roles, certificates, and initial schema and demo
setup. Database credentials belong in the ignored `apps/server/.env` file.

**Local Docker PostgreSQL.** Start Docker and run `npm run setup`. This installs
the locked dependencies, prepares the environment, starts PostgreSQL, applies
migrations and seeds the demo workspace if it is absent. If you already have
hosted settings, follow the [database switching instructions](docs/hosted-postgres.md#switch-to-local-postgresql)
first. Run `npm run db:up` on later sessions if the local database is stopped.

Once your chosen database is ready, start both apps with `npm run dev`. Open
[the client on port 5173](http://localhost:5173). The API listens on port 3000.
For a seeded workspace, sign in as `demo@savent.app` with `Demo1234!`. The
demo dataset uses fixed reporting months. The sign-in page shows those sample
credentials only in Vite development mode; the production build omits the hint.

## Verify changes

Vitest covers shared contracts, React interactions, and Express integration
through Supertest. With Docker running:

```bash
npm run test:setup
npm run check
npm audit --omit=dev
```

`test:setup` starts and seeds a disposable `savent_test` database on
`127.0.0.1:55432`. Tests require `TEST_DATABASE_URL` and reject other database
targets. Rerun setup after restarting the test container. To stop it, run
`docker compose stop test-database`.

GitHub Actions uses its own PostgreSQL service, runs the same quality gate,
checks production dependencies for high and critical findings, and builds the
client, API and migration images.

| Command                              | Purpose                                                               |
| ------------------------------------ | --------------------------------------------------------------------- |
| `npm run dev`                        | Start the client and API                                              |
| `npm run db:up` / `npm run db:down`  | Start or stop local development PostgreSQL                            |
| `npm run db:migrate:status`          | Check the selected migration database                                 |
| `npm run db:migrate:deploy`          | Apply committed migrations                                            |
| `npm run db:migrate:linux -- status` | Check hosted migrations with the Linux engine when native TLS fails   |
| `npm run db:seed`                    | Create the synthetic demo workspace once in a development database    |
| `npm run check`                      | Check formatting and lint, type-check, test, and build all workspaces |

## Deployment and limits

The [deployment runbook](docs/deployment.md) covers Nginx, the migration job,
health checks, secrets, backups, and rollback. The production container workflow
is available for a future deployment with its own database and HTTPS.

Savent is a portfolio application with manual entry and AUD balances. It does
not connect to banks or process payments. See the
[contribution guide](CONTRIBUTING.md) for local development and PR conventions.
