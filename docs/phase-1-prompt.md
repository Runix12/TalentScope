# TALENTSCOPE — PHASE 1: PROJECT FOUNDATION

You are the lead software architect and senior full-stack developer responsible for building TalentScope.
Read the project's CLAUDE.md, `docs/blueprint.md` and `docs/brand.md` before starting.

## Objective
Build the technical foundation of a professional AI-powered recruitment intelligence platform for the cleanroom technology and high-tech manufacturing industry in Belgium, in the ABN Cleanroom Technology house style.
For this first phase, focus exclusively on the project foundation and initial application interface.

## Step 1 — Inspect and plan
1. Inspect the existing project directory (it contains CLAUDE.md, docs/ and public/brand/ only).
2. Check what is installed and propose the project structure (see blueprint §10.1).
3. Identify missing configuration and risks, then proceed — do not stop after planning.
Do not overwrite existing files without checking them first.

## Step 2 — Initialize the application
- Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, ESLint
- Supabase client configuration (browser + server helpers; no live project yet)
- Environment variable validation with Zod; the app must start without Supabase/Claude credentials and show "not configured" states
- `.env.example` without real credentials; `.gitignore` covering `.env*` except `.env.example`
Use stable, compatible versions and verify current official documentation.

## Step 3 — Application shell
Sidebar: Dashboard, Jobs, Candidates, Sourcing, Matching, Pipeline, Analytics, Settings.
Top bar: global search placeholder, notifications placeholder, user profile, workspace name ("ABN Cleanroom Technology").
Dashboard: active vacancies, total candidate profiles, new candidates this week, candidates awaiting review, recent sourcing activity, recent candidate discoveries, active vacancy overview.
Other routes: clear empty states describing what the module will do and in which phase.
Use clearly labeled demo data only where necessary (visible "Demo data" badge). Never present invented people as real candidates — use obviously fictional placeholders.

## Step 4 — Design
- ABN brand per `docs/brand.md`: palette mapped to Tailwind/shadcn tokens, Montserrat headings, Inter body, official logo file.
- Modern, minimal B2B SaaS; clear hierarchy, consistent spacing.
- Responsive desktop and mobile (collapsible sidebar).
- Accessible components (contrast, focus states, keyboard nav) and sensible empty states.
- No generic AI landing-page aesthetics.

## Step 5 — Architecture
Modular folders under `src/features/` for jobs, candidates, sourcing, matching, crm, analytics; shared components; `src/lib/supabase`, `src/lib/claude`, `src/lib/validation`, `src/lib/permissions`. Keep business logic out of presentation components. Add the `.claude/skills/` and `.claude/agents/` stubs from blueprint §10.2.

## Step 6 — Explicit exclusions
No LinkedIn scraping. No bypassing authentication, platform restrictions or rate limits. No fake AI functionality. Do not claim integrations work without credentials. Do not implement the full system in this phase.

## Step 7 — Verification
Run the production build, TypeScript check and lint; fix errors. Verify navigation and responsive layout (Playwright smoke test if feasible). Confirm no secrets are exposed.

## Deliverables
1. Working application foundation, committed and pushed on a branch with a pull request.
2. README with installation and startup instructions.
3. List of unfinished functionality.
4. Recommended Phase 2 plan (auth, organizations, roles, migrations, RLS, seed data).
