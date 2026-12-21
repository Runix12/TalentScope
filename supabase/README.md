# Supabase

Local development uses the Supabase CLI (`npm run db:start`, Docker required). Configuration is in
`config.jsonc`.

- `migrations/` — versioned SQL. Every schema change is a new migration.
  - `20261218100000_tenancy_and_access.sql` — organizations, profiles, invitations, audit log,
    role/permission helpers (`private` schema), invitation trigger, bootstrap function, RLS.
  - `20261218100100_recruitment_core.sql` — recruitment schema (blueprint §5) with RLS, column
    grants, composite organization foreign keys, pipeline stage guard and stage history.
- `seed.sql` — **fictional** local data (two organizations, four password users). Local only; never
  load it into a hosted project.
- `tests/` — pgTAP suites, run with `npm run test:db`. `_fixtures.psql` builds two organizations
  with one row in every table; each test file runs in a transaction that is rolled back.

Rules for new tables: `organization_id` with a composite foreign key to its parent, RLS enabled,
policies via `private.can(organization_id, '<permission>')`, column-level update grants that
exclude identity and audit columns, `updated_at` and audit triggers, and an isolation test (the
isolation suite fails if a new organization-scoped table is not covered).

The first organization and admin are created once with
`select private.bootstrap_organization('<organization name>', '<admin e-mail>');` (see the README).

See `.claude/skills/database-management/SKILL.md`.
