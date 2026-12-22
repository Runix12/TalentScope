# TalentScope

Recruitment intelligence platform for cleanroom technology and high-tech manufacturing in
Belgium — internal tool of ABN Cleanroom Technology NV.

> **Status: Phase 7 — all MVP phases built; production setup pending.** Built: Microsoft sign-in for ABN accounts
> with invite-only access and roles, the recruitment schema with row-level security (Phase 2);
> vacancies, candidates with source provenance, pipeline, activities, tasks, GDPR records,
> dashboard and search (Phase 3); Job Intelligence and explainable, evidence-based matching with
> recruiter review (Phase 4); a controlled candidate import with source adapters, deduplication
> and a run log (Phase 5); a weekly n8n run with AI assessments within limits, a counts-only
> summary, manual runs and a run log (Phase 6); analytics, an audit log viewer, data export for
> access requests, undoing imports, security hardening, a restore test and operations runbooks
> (Phase 7). Without a Supabase project the app runs in demo mode with clearly
> labelled **fictional demo data**.

Product specification: [`docs/blueprint.md`](docs/blueprint.md) · Brand: [`docs/brand.md`](docs/brand.md),
[`docs/design-tokens.md`](docs/design-tokens.md) · Operations: [`docs/operations/`](docs/operations/README.md) · Phase 3 plan: [`docs/phase-3-plan.md`](docs/phase-3-plan.md) ·
Working rules: [`CLAUDE.md`](CLAUDE.md)

## Stack

| Area | Choice |
|---|---|
| Framework | Next.js 16.5 (App Router, Cache Components), React 19, TypeScript 5 |
| UI | Tailwind CSS 4, shadcn/ui (new-york-v4 primitives on Radix), lucide-react |
| Data / auth | Supabase Postgres + Auth (`@supabase/ssr`), Microsoft Entra ID sign-in, Supabase CLI for local dev |
| AI | Anthropic Claude API (`@anthropic-ai/sdk`) — server-only, structured outputs validated with Zod |
| Validation | Zod 4 |
| Tests | Vitest (unit), pgTAP (database), Playwright (end-to-end, demo and signed-in) |

## Requirements

- Node.js 22 LTS (or newer) and npm 10
- For sign-in and data: Docker (local Supabase stack), or a hosted Supabase project
- Without Supabase the app still runs, in **demo mode** (no sign-in, demo data only)

## Getting started

```bash
npm install
```

```bash
cp .env.example .env.local
```

All variables are optional. Leave the Supabase values empty to run in demo mode.

```bash
npm run dev
```

Open http://localhost:3000 — it redirects to `/dashboard`.

### Local database and sign-in

```bash
npm run db:start
```

This starts a local Supabase stack in Docker, applies `supabase/migrations/` and loads
`supabase/seed.sql` (fictional organizations and users). Then put the local values in `.env.local`
(`npx supabase status` prints them):

```bash
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key from supabase status>
TALENTSCOPE_DEV_PASSWORD_LOGIN=true
```

With `TALENTSCOPE_DEV_PASSWORD_LOGIN=true` **and** a Supabase URL on localhost, the sign-in page
also offers e-mail/password sign-in for the seeded users (`admin@example.com`,
`recruiter@example.com`, `viewer@example.com`, `other-admin@example.com`; password
`talentscope-local`). Against a hosted project this option never appears.

`npm run db:reset` re-applies migrations and seed data. `npm run db:stop` stops the stack.

### Production build

```bash
npm run build
```

```bash
npm start
```

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint (Next.js core-web-vitals + TypeScript) |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright smoke tests (desktop + mobile) against a production build — run `npm run build` first; first time: `npx playwright install chromium` |
| `npm run db:start` / `db:reset` / `db:stop` | Local Supabase stack (Docker): start, re-apply migrations + seed, stop |
| `npm run test:db` | pgTAP database tests (RLS isolation, roles, pipeline guard, invitations, retention, candidate and CRM rules) against the local stack; needs `pg_prove` (`apt install libtap-parser-sourcehandler-pgtap-perl`) |
| `npm run db:restore-test` | Dumps the local database, restores it into a scratch database and compares row counts and RLS (see `docs/operations/backup-and-restore.md`) |
| `npm run db:types` | Regenerates `src/types/database.ts` from the local database |
| `npm run build:e2e-auth` / `test:e2e:auth` | Builds against the local stack into `.next-e2e-auth`, then runs the signed-in Playwright suite (resets the local database) |
| `npm run check:secrets` | Scans the client bundle (`.next/static`) for server secrets — run after a build |
| `npm run verify` | typecheck + lint + unit tests + build + secret scan |

## Environment variables

See [`.env.example`](.env.example).

| Variable | Scope | Phase | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_WORKSPACE_NAME` | public | 1 | Top-bar workspace name; default "ABN Cleanroom Technology" |
| `NEXT_PUBLIC_SUPABASE_URL` | public | 2 | Inlined at build time |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public | 2 | Browser-safe; data protected by RLS |
| `SUPABASE_SECRET_KEY` | server | 4 | Server-only writes of AI assessments and match scores, after an RLS-checked read. Bypasses RLS. AI stays off without it |
| `AUTH_ALLOWED_EMAIL_DOMAINS` | server | 2 | Optional comma-separated allow-list (e.g. the ABN domain), checked after sign-in |
| `TALENTSCOPE_DEV_PASSWORD_LOGIN` | server | 2 | `true` enables password sign-in, only with a localhost Supabase URL |
| `TALENTSCOPE_EMAIL_LINK_SIGNIN` | server | 8 | `true` adds sign-in by e-mail link for the prototype phase; only together with `AUTH_ALLOWED_EMAIL_DOMAINS` |
| `ANTHROPIC_API_KEY` | server | 4 | Never exposed to the browser |
| `ANTHROPIC_MODEL` | server | 4 | Default `claude-opus-5-5` |
| `TALENTSCOPE_AUTOMATION_SECRET` | server | 6 | Bearer secret for the n8n endpoint `POST /api/automation/run`, at least 32 characters; endpoint off without it |
| `TALENTSCOPE_AI_PROVIDER` | server | 4 | Tests only: `fixture` = deterministic output instead of Claude; ignored unless Supabase is localhost |

Values are validated with Zod (`src/lib/env.ts`). Missing or invalid values never crash the app;
**Settings → Integrations** shows each integration as *Not configured*, *Configured* or *Invalid*.
"Configured" means credentials are present, not that a connection was tested.

## Authentication and access

- **Sign-in:** Microsoft Entra ID (ABN accounts) through Supabase Auth (OAuth with PKCE,
  callback `/auth/callback`). Sessions are cookies refreshed by `src/proxy.ts`.
- **Invite-only access:** signing in creates no access by itself. A person gets a profile (and a
  role) only from an open invitation for their e-mail address; without one they see
  *No access yet*. Admins invite, revoke, change roles and deactivate in **Settings → Team**.
- **Roles:** Admin, Recruiter, Viewer (`src/lib/permissions`). The same matrix is enforced in the
  database (`private.role_has_permission`); a unit test fails if the two drift apart.
- **Enforcement in three layers:** the proxy redirects visitors without a session; pages and server
  actions re-check the session and permission on the server; Postgres row-level security,
  column grants and triggers enforce organization isolation and roles for every query.
- **Safeguards in the database:** members cannot change their own role or status, an organization
  always keeps one active admin, `organization_id` can never be changed, and automated actors
  cannot move a candidate into a recruiter decision stage (shortlisted, contacted, hired, …).
  Every change to organizations, profiles, invitations and recruitment data is written to
  `audit_logs` (column names only, never values).
- **Retention:** candidate (contact) data is kept **6 months after the last contact**
  (`organizations.candidate_retention_months`, default 6, admins can change it in
  **Settings → Data retention**). The last contact is the latest of: profile created, profile
  collected again by a source, a call / e-mail / message / meeting, or a pipeline step; internal
  notes do not count. `public.candidate_retention` gives each candidate's retention date.
  Nothing is deleted automatically: candidates past their date are counted in Settings and get a
  review list in the candidates module; deletion is a separate, recorded action.

### Prototype sign-in by e-mail link (before Microsoft sign-in exists)

For a first, private prototype without the Entra ID app registration:

1. **Supabase → Authentication → Sign In / Providers → Email**: keep it enabled.
2. **Supabase → Authentication → URL Configuration**: Site URL = the app URL; add
   `https://<app-host>/auth/callback` to the redirect URLs.
3. Set `TALENTSCOPE_EMAIL_LINK_SIGNIN=true` and `AUTH_ALLOWED_EMAIL_DOMAINS=abn-cleanroomtechnology.com`
   on the host. Without the domain list the option stays off.
4. Create the organization and first admin with `private.bootstrap_organization` (step 7 below).

The sign-in page then offers "Email me a sign-in link". Links go only to allowed domains, work once,
must be opened in the browser that asked for them, and give access only to invited people. The
callback checks the domain again. Supabase's built-in e-mail service is meant for testing and is
rate-limited; check its current limits in the Supabase documentation, or configure your own SMTP
server under Authentication → Emails. Once Microsoft sign-in works, remove the variable and disable
the Email provider.

### Setting up Microsoft sign-in (hosted Supabase project)

Use an EU region for the Supabase project. Then:

1. **Entra ID (Azure portal) → App registrations → New registration**
   - Supported account types: *Accounts in this organizational directory only* (single tenant).
   - Redirect URI (Web): `https://<project-ref>.supabase.co/auth/v1/callback`.
   - Create a client secret. Under *Token configuration*, add the optional `email` claim.
     Check the current Supabase guide for Azure for any additional claims it requires
     (it has asked for `xms_edov` to verify e-mail ownership).
2. **Supabase → Authentication → Sign In / Providers → Azure**: enable, paste the client ID and
   secret, and set the *Azure Tenant URL* to `https://login.microsoftonline.com/<directory (tenant) id>`
   so only the ABN directory can sign in.
3. **Supabase → Authentication → Sign In / Providers → Email**: disable it for hosted projects
   (password sign-in is for local development only).
4. **Supabase → Authentication → URL Configuration**: Site URL = the app URL; add
   `https://<app-host>/auth/callback` to the redirect URLs.
5. Apply the migrations: run the **Database migrations** workflow in GitHub Actions (preview
   first, then apply), or from a trusted machine `npx supabase link --project-ref <ref>` then
   `npx supabase db push --remote`. Do **not** load `seed.sql` into a hosted project.
6. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and optionally
   `AUTH_ALLOWED_EMAIL_DOMAINS` in the app environment, and build.
7. **Create the organization and the first admin** once, in the Supabase SQL editor:

   ```sql
   select private.bootstrap_organization('ABN Cleanroom Technology', '<first admin e-mail>');
   ```

   The admin then signs in with Microsoft and invites everyone else from Settings → Team.
   Bootstrap refuses to run when an organization already exists, and only the database owner can
   call it.

For local testing of Microsoft sign-in, set `"enabled": true` for `auth.external.azure` in
`supabase/config.jsonc` and provide `SUPABASE_AUTH_EXTERNAL_AZURE_CLIENT_ID`,
`SUPABASE_AUTH_EXTERNAL_AZURE_SECRET` and `SUPABASE_AUTH_EXTERNAL_AZURE_URL` in the shell that
runs `npm run db:start` (redirect URI `http://127.0.0.1:54321/auth/v1/callback`).

## Project structure

```
src/
  app/                    Routes (App Router)
    (app)/                Signed-in area: auth gate + app shell
      dashboard/ jobs/ candidates/ pipeline/ search/ sourcing/ matching/ analytics/ settings/
    sign-in/ access-pending/ auth/callback/   Authentication pages and OAuth callback
    layout.tsx            Fonts, metadata, providers
    globals.css           ABN theme tokens (Tailwind/shadcn)
  components/
    ui/                   shadcn/ui primitives (vendored)
    layout/               App shell, sidebar, top bar
    common/               Page header, module placeholder, demo badge, stat card, ...
    brand/                Official logo components
  features/               One folder per module: metadata, queries, domain logic, components
    dashboard/ jobs/ candidates/ crm/ search/ sourcing/ matching/ analytics/ settings/
  lib/
    auth/                 Session context, server actions, redirect/domain rules
    supabase/             Browser, server and proxy (session refresh + redirect) clients
    claude/               Server-only Claude client and configuration
    validation/           Zod schemas: jobs, candidates, pipeline, CRM (activities, tasks, GDPR), shared types
    permissions/          Role → permission policy (admin, recruiter, viewer)
    brand/                Palette tokens and contrast helpers (for tests)
    env.ts, env.server.ts Environment validation (public / server-only)
  config/navigation.ts    Sidebar navigation
  types/database.ts       Generated database types (npm run db:types)
  proxy.ts                Next.js proxy (formerly middleware): session refresh, sign-in redirect
supabase/                 config.jsonc, migrations/, seed.sql (fictional, local only), tests/ (pgTAP)
workflows/n8n/            n8n workflow export for the weekly run (see its README)
tests/                    unit/, e2e/ (demo mode), e2e-auth/ (signed-in, local Supabase)
.claude/                  Claude Code skills and agents for this project
```

## Guardrails built into the foundation

- **No fake functionality.** Modules that are not built show what they will do and in which phase.
- **Demo data** is fictional, anonymous ("Demo profile 01"), visibly badged and covered by tests.
- **No secrets in the browser.** Server-only modules use `import "server-only"`; the build is
  scanned with `npm run check:secrets`.
- **Recruiter control.** `isTransitionAllowed` (app) and a database trigger block automated actors from moving matches into
  decision stages (shortlisted, contacted, hired, …).
- **Authorized sourcing only.** No scraping code; sourcing is a placeholder until a licensed or
  approved provider is chosen.

## Phase 7 — what is done and what is not

**Done**
- **Analytics** (`/analytics`, every role): weekly sourcing yield over 12 weeks against the 10–25
  target, pipeline conversion (matches that ever reached each stage, from current stage and
  history), match score distribution (unscored matches shown apart, never as low), source
  performance (profiles per source reaching shortlisted / contacted) and data quality and
  freshness. Counts only; every chart has a table view and per-bar descriptions.
- **Audit log viewer** (Settings → Audit log, admins): who created, changed, deleted or exported
  which record, filterable by record type and action, with changed field names only.
- **Data subject requests:** candidate page → *Export all data* (admins) returns everything held
  about the candidate as JSON and writes an audit entry first. Erasure and objection already
  existed (Phase 3).
- **Source-level deletion:** sourcing run → *Undo this import* (admins) removes the profiles the
  import created, except those a recruiter has worked with since; the run log stays as evidence.
- **Hardening:** Content-Security-Policy, HSTS, COOP and the existing headers; 60 AI requests per
  user per hour; error pages without internals; public `/api/health` for uptime monitoring;
  `npm audit` and the restore test in CI.
- **Operations:** runbooks for deployment, backup and restore, monitoring, incident response,
  privacy operations and AI governance, and the security review
  ([`docs/operations/`](docs/operations/README.md)).
- Tests: pgTAP 219, unit 135, demo e2e 18, signed-in e2e 36, restore test.

**Not done / needs ABN**
- Production setup (hosting choice, Supabase project, Entra ID, keys, n8n) — see
  `docs/operations/deployment.md`.
- A restore test on production backups, a penetration test, the DPIA and the EU AI Act
  assessment.

## Phase 6 — what is done and what is not

**Done**
- **Weekly run** (blueprint §8): the n8n workflow [`workflows/n8n/weekly-automation.json`](workflows/n8n/README.md)
  calls `POST /api/automation/run` every Monday at 07:00 (Europe/Brussels) with a Bearer secret,
  and repeats the call until the run is done. Each call works for about 40 seconds.
- **Idempotent and retry-safe:** one run per organization per ISO week (`weekly:2026-W52`); a
  repeated call never processes a week twice, an interrupted run continues where it stopped, and a
  heartbeat lock stops two workers from processing the same run. After three unexpected errors a
  run is marked failed.
- **Steps:** (1) authorized API sources — none approved yet, and the run says so honestly;
  (2) AI match assessments for matches in *Discovered* / *To review* on open vacancies with
  approved requirements, only when no assessment exists for the current profile, vacancy and
  prompt version, up to a per-run limit (spend cap). The same verification as a manual assessment
  applies (quotes checked against the profile, answers mentioning protected characteristics
  discarded); the pipeline stage is never changed; (3) a **summary with counts only**: new
  profiles per source against the 10–25 target, matches awaiting review, import rows to check,
  privacy notices to send (and older than 30 days), profiles past their retention date, overdue
  tasks, open vacancies with low candidate flow.
- **Controls:** Settings → *Weekly automation* (admins): pause switch (new organizations start
  paused), AI assessments on/off, maximum assessments per run. Sourcing: **Run now** (recruiters
  and admins), run log with **Continue** for unfinished runs, latest summary. Dashboard:
  *Weekly summary* card. Settings → Integrations shows whether the n8n secret is configured.
- **Security:** the endpoint compares the secret in constant time and is off without a secret of
  at least 32 characters; runs are written only by the server; members read their own
  organization's settings and runs (RLS); only admins change the settings.
- Tests: pgTAP 207, unit 128, demo e2e 18, signed-in e2e 31.

**Not done / needs a decision**
- Sending the summary: the n8n e-mail node ships disabled; choose SMTP or Microsoft Teams and the
  recipients in n8n.
- In-app notifications are not built; the summary is on the dashboard and in the n8n message.
- Collecting profiles automatically needs an approved API source (see Phase 5).

## Phase 5 — what is done and what is not

No API data provider is approved yet, so Phase 5 delivers the blueprint's alternative: a
**controlled import path** built as the first source adapter.

**Done**
- **Source adapter interface** (`src/lib/sourcing/adapter.ts`): every source turns its own format
  into normalized profiles plus provenance; a licensed provider's API can be added as another
  adapter without touching the import engine.
- **CSV import** (`/sourcing/new`, or "Import candidates" on a vacancy): up to 500 rows / 1 MB,
  comma or semicolon separated (Belgian Excel), column names in English, Dutch or French.
  Unrecognised columns (e.g. date of birth) are ignored and never stored; rows with wording about
  protected characteristics are refused. The recruiter must declare the origin of the file and
  confirm lawful, permitted recruitment use; both are stored with every profile. LinkedIn exports
  are deliberately not offered.
- **Deduplication:** a known source reference or e-mail address links the existing profile (and
  records the new source); a matching name never merges automatically: the row is logged as
  *Needs review* and nothing is created.
- **New profiles** get provenance, an "unverified" skill list, a GDPR record with the privacy
  notice marked *not sent yet* (art. 14), and a link to the vacancy in stage **Discovered** only.
- **Run log** (`/sourcing`, run page): status, counts, columns read, origin and a result per row.
  Status, counts and results are written only by the server; runs cannot be edited or deleted
  from the browser. The same file for the same vacancy is never imported twice.
- Tests: pgTAP 187, unit 115, demo e2e 18, signed-in e2e 27.

**Not done / needs a decision**
- An API provider (LinkedIn integration or a data provider) needs licences, a vendor assessment
  and a contract first; then it becomes a new adapter.
- Imports run inside the request (max 500 rows).
- Undoing a whole import (source-level deletion) and merging duplicates are manual for now.

## Phase 4 — what is done and what is not

**Done**
- **Job Intelligence** (vacancy page): Claude analyses the description into a standard title,
  seniority, must/nice requirements, NL/FR/EN title variants, industry terms, adjacent sectors,
  languages, travel and open questions. Every proposal carries the quote it rests on; quotes are
  checked against the text, unverified proposals are flagged and not preselected, proposals about
  protected characteristics are removed. Only what a recruiter selects is applied: requirements
  (with the AI evidence and approver in their notes) and approved sourcing keywords (stamped with
  who and when). The analysis shows as outdated when the vacancy changes.
- **Matching** (`/matching`, match page, links from profiles and the pipeline board): on request,
  Claude rates six criteria (experience 25, skills 25, industry 20, seniority 10, education 10,
  location 10) with quotes from the profile and checks each approved requirement. Quotes that do
  not occur in the profile are dropped and the rating becomes "unknown". The score is calculated
  in code (`match-score-v1`): unknown criteria are left out, below 40% evidence coverage there is
  no score ("Insufficient data"), and confidence depends on coverage. The page shows evidence,
  gaps, unknowns, requirement coverage, model, prompt and score version, history and freshness.
  The pipeline stage is never changed by AI.
- Data minimisation: the candidate's name, contact details and profile link are never sent to
  the model. Answers mentioning protected characteristics are discarded.
- Database: scores, assessments and reviewer fields can only be written by the server; assessments
  are immutable, organization-scoped (entity and author checked) and deleted with their subject.
- Claude calls use structured outputs (Zod), `effort: high`, typed error handling and
  **server-side refusal fallbacks** (`fallbacks: "default"`): a refused request may be answered
  by a fallback model; the model that answered is stored.
- Tests: pgTAP 174, unit 106, demo e2e 18, signed-in e2e 24 (fixture provider, never the live API).

**Not done / needs a decision before production**
- An **EU AI Act** assessment: recruitment AI is high-risk (human oversight, logging, transparency
  towards candidates, data governance). Also a DPIA under GDPR.
- Live Claude calls were not exercised in tests; they need `ANTHROPIC_API_KEY` and
  `SUPABASE_SECRET_KEY` on the server.
- Candidate Intelligence (§6.2: CV parsing, profile summaries), batch matching and configurable
  weights. Audit entries for AI writes show actor "system"; the requesting user is in
  `ai_assessments.created_by`.

## Phase 3 — what is done and what is not

**Done**
- **Vacancies:** list with search and status filter, detail, create/edit, status changes
  (draft → open → paused → closed, reopen), must-have / nice-to-have requirements.
- **Candidates:** list with search, region and "retention date passed" filters; profile with
  contact details, sources, retention dates, experience, education and skills. Every item shows
  where it came from; missing facts are shown as "Unknown". Manual entry records how the profile
  reached the recruiter. A duplicate e-mail is blocked; a same name + company asks for explicit
  confirmation (accent-insensitive). Deleting needs a typed confirmation.
- **Pipeline:** link a candidate to vacancies, move stages per vacancy with an optional reason,
  stage history with who and when, overview per vacancy and a board per vacancy.
- **Activities and tasks:** notes, calls, e-mails, messages and meetings (contact moments restart
  the 6-month retention period); tasks with assignee and due date, overdue marking.
- **GDPR records:** legal basis, purpose, privacy notice status and date, objection and
  withdrawal, with a warning on the profile.
- **Dashboard** on live organization data with "My open tasks"; **global search** over
  candidates, vacancies and activity notes.
- Database rules: author, task creator and reviewer are set by the database; activities and tasks
  can only point at the same candidate's vacancy link; assignees must be in the organization;
  consent bookkeeping rules (pgTAP, 159 tests in total).
- Forms keep the entered values when validation fails.
- Tests: 94 unit tests, 18 demo-mode e2e tests, 19 signed-in e2e tests (recruiter, viewer and
  another organization).

**Not done (later phases)**
- CV upload and parsing (needs file storage under the retention rule).
- Authorized sourcing integrations (Phase 5), weekly n8n
  automation and notifications (Phase 6), analytics, audit log viewer and data-subject requests
  (Phase 7).
- Drag-and-drop on the pipeline board (stage changes use an explicit form).
- Automatic deletion when the retention date has passed: records are flagged for review.

## Phase 2 — what is done and what is not

**Done**
- Supabase CLI setup and two migrations: tenancy and access (organizations, profiles, invitations,
  audit log, role helpers, bootstrap) and the core recruitment schema from blueprint §5
  (jobs, requirements, candidates with experience/education/skills and source provenance,
  job matches with stage history, AI assessments, sourcing runs/results, activities, tasks,
  consent records). RLS on all 19 tables; composite foreign keys stop cross-organization links.
- Retention: 6 months after the last contact, per candidate retention dates, Settings card.
- 134 pgTAP tests: isolation for every organization-scoped table, role permissions, column
  protection, last-admin and self-change protection, pipeline stage guard and history,
  invitation and bootstrap flow, verified-e-mail requirement, retention calculation.
- Microsoft sign-in, sign-out, access-pending page, route protection, optional domain allow-list,
  open-redirect protection; top bar shows the user, role and organization.
- Settings → Team: members, roles, (de)activation, invitations (admin), read-only for others.
- CI job that runs the database tests, checks generated types and runs the signed-in e2e suite.

**Not done (later phases)**
- Audit log viewer and data-subject requests (Phase 7).
- Microsoft sign-in has not been tested against the real ABN tenant: that needs the Entra ID app
  registration and a hosted Supabase project (see above). The flow is covered locally with
  password sign-in, which uses the same session, profile and invitation logic.
- Not yet deployed to a test environment.

**Known limitations**
- Light theme only; no dark mode.
- `NEXT_PUBLIC_*` values are inlined at build time: build with the Supabase values set, and rebuild
  after changing them. A build without them runs in demo mode.
- The sidebar always starts expanded after a reload.

**Phase 1 (foundation, merged):** branded app shell, navigation, dashboard with demo data,
module placeholders, environment validation, security headers, accessibility and contrast tests.
