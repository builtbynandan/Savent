# Contributing to Savent

Thank you for helping improve Savent. Focused issues and pull requests are
welcome.

## Local development

See the [README](README.md#get-started) for local and hosted PostgreSQL setup.
Keep feature-specific UI code and its tests together. See the
[architecture guide](docs/architecture.md) for the client, API and contract boundaries.

## Before opening a pull request

Run the same validation used by continuous integration:

```bash
npm run test:setup
npm run check
npm audit --omit=dev
```

If you changed the Prisma schema, select an isolated local development database
before creating and committing a migration:

```bash
npm run db:migrate
```

The root manifest pins a patched Effect 3 release because Prisma 7.10.1 pins
an affected version in its CLI configuration package. Revisit the override
when Prisma updates its pin. Savent's request handlers use Zod and do not
construct schemas through Effect. [Effect advisory](https://github.com/advisories/GHSA-7589-6fvf-x4pw)

Never commit `.env` files, database credentials, generated Prisma code, or
build output.

## Commit messages

Savent uses short conventional commit messages:

```text
feat: add transaction creation
fix: reject invalid transfer accounts
test: cover transaction validation
docs: explain local setup
chore: update development tooling
```

Use `feat` for a new user-facing capability, `fix` for a bug fix, and the
other prefixes for work that does not change product behaviour.

## Pull requests

- Keep each pull request focused on one change.
- Explain what changed and how you verified it.
- Add or update tests when behaviour changes.
- Include screenshots for visible interface changes.
- Link the related issue when one exists.
