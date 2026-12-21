# Recommended Phase 2 plan — Authentication & database

> **Status: implemented in Phase 2** (see README "Phase 2 — what is done and what is not").
> Decisions taken: Microsoft Entra ID sign-in with ABN accounts; the project owner is the first
> admin (via `private.bootstrap_organization`); candidate retention 6 months after the last contact.

Goal (blueprint §11): users can sign in; access boundaries are tested; the core schema
migrates cleanly.

## 0. Decisions needed first
1. Supabase project and **EU hosting region** (e.g. Frankfurt), separate dev / staging / prod projects.
2. Sign-in method: Microsoft Entra ID (SSO for ABN accounts) via Supabase Auth, or email magic link as interim.
3. Who are the first admins; is access organization-wide or also per job/team?
4. Initial retention periods for candidate data (needed before any real data is imported).

## 1. Supabase setup (day 1)
- Supabase CLI in the repo (`supabase init`), local development with `supabase start`.
- Environment variables per `.env.example`; Vercel (or equivalent) test environment.
- Generate TypeScript types (`supabase gen types`) into `src/types/database.ts`.

## 2. Migrations (core tenancy and security)
1. `organizations` (id, name, created_at).
2. `profiles` (id = auth.users.id, organization_id, full_name, role `admin|recruiter|viewer`).
3. `audit_logs` (user_id, organization_id, action, entity_type, entity_id, metadata, created_at).
4. Helper SQL functions: `current_organization_id()`, `current_role()` (security definer, stable).
5. Trigger: create `profiles` row on sign-up (invite-only; no open registration).

## 3. Core recruitment schema (blueprint §5.1), RLS on every table
`jobs`, `job_requirements`, `candidates`, `candidate_experience`, `candidate_education`,
`candidate_skills`, `candidate_sources`, `job_matches` (pipeline stage lives here),
`ai_assessments`, `sourcing_runs`, `sourcing_results`, `activities`, `tasks`, `consent_records`.
- UUID PKs, FKs, timestamps, `updated_at` triggers.
- Indexes from §5.3; unique `(organization_id, provider, source_reference)` for deduplication.
- Policies mirror `src/lib/permissions` (viewer read-only; recruiter write on recruitment data;
  admin manages workspace, users, integrations, retention).
- DB check or trigger mirroring `isTransitionAllowed`: non-human actors cannot set decision stages.

## 4. Application
- Sign-in / sign-out pages (brand gradient hero), invite flow for admins.
- `src/proxy.ts`: redirect unauthenticated users to `/sign-in` (optimistic), plus server-side
  checks in every data access function (`getClaims()` + role from `profiles`).
- `src/lib/permissions` server helper `requirePermission(permission)` for server actions.
- Top bar shows the signed-in user, role and organization; Settings → Users (admin only).
- Replace dashboard demo queries with organization-scoped queries once data exists; keep
  demo mode only for an empty workspace, still badged.

## 5. Seed data
- `supabase/seed.sql`: two fictional organizations, users with each role, fictional vacancies
  and anonymous candidates — used for isolation tests and local development.

## 6. Tests (exit criteria)
- RLS tests (pgTAP in `supabase/tests/` or Vitest against local Supabase):
  - user of org A cannot read/write any row of org B (every table);
  - viewer cannot write; recruiter cannot manage users/integrations;
  - system actor cannot move a match to a decision stage.
- E2E: sign-in, sign-out, protected route redirect, role-based Settings visibility.
- `npm run verify` and secret scan in CI; migrations apply cleanly from scratch (`supabase db reset`).

## 7. Privacy groundwork
- Document lawful basis and data sources (start of DPIA screening).
- Retention configuration table and a scheduled job design (implementation in Phase 7).
- Audit log writes for sign-in, role changes and record changes.
