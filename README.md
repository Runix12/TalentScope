# TalentScope

Recruitment intelligence platform for cleanroom technology and high-tech manufacturing in
Belgium — internal tool of ABN Cleanroom Technology NV.

> **Status: Phase 1 — Foundation.** Application shell, navigation, branded UI, environment
> validation and integration scaffolding. No database, authentication, sourcing or AI features
> are active yet. The dashboard shows clearly labelled **fictional demo data**.

Product specification: [`docs/blueprint.md`](docs/blueprint.md) · Brand: [`docs/brand.md`](docs/brand.md),
[`docs/design-tokens.md`](docs/design-tokens.md) · Next phase: [`docs/phase-2-plan.md`](docs/phase-2-plan.md) ·
Working rules: [`CLAUDE.md`](CLAUDE.md)

## Stack

| Area | Choice |
|---|---|
| Framework | Next.js 16.5 (App Router, Cache Components), React 19, TypeScript 5 |
| UI | Tailwind CSS 4, shadcn/ui (new-york-v4 primitives on Radix), lucide-react |
| Data / auth | Supabase (`@supabase/ssr`, `@supabase/supabase-js`) — client helpers only in Phase 1 |
| AI | Anthropic Claude API (`@anthropic-ai/sdk`) — server-only client factory, no calls in Phase 1 |
| Validation | Zod 4 |
| Tests | Vitest (unit), Playwright (end-to-end) |

## Requirements

- Node.js 22 LTS (or newer) and npm 10
- No accounts or credentials are needed to run Phase 1

## Getting started

```bash
npm install
```

```bash
cp .env.example .env.local
```

All variables in `.env.local` are optional in Phase 1. Leave them empty to run in "not configured" mode.

```bash
npm run dev
```

Open http://localhost:3000 — it redirects to `/dashboard`.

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
| `npm run check:secrets` | Scans the client bundle (`.next/static`) for server secrets — run after a build |
| `npm run verify` | typecheck + lint + unit tests + build + secret scan |

## Environment variables

See [`.env.example`](.env.example).

| Variable | Scope | Phase | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_WORKSPACE_NAME` | public | 1 | Top-bar workspace name; default "ABN Cleanroom Technology" |
| `NEXT_PUBLIC_SUPABASE_URL` | public | 2 | Inlined at build time |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public | 2 | Browser-safe; data protected by RLS |
| `SUPABASE_SECRET_KEY` | server | 2+ | Privileged server jobs only; bypasses RLS |
| `ANTHROPIC_API_KEY` | server | 4 | Never exposed to the browser |
| `ANTHROPIC_MODEL` | server | 4 | Default `claude-opus-5-5` |

Values are validated with Zod (`src/lib/env.ts`). Missing or invalid values never crash the app;
**Settings → Integrations** shows each integration as *Not configured*, *Configured* or *Invalid*.
"Configured" means credentials are present, not that a connection was tested.

## Project structure

```
src/
  app/                    Routes (App Router)
    (app)/                Authenticated-area layout with the app shell
      dashboard/ jobs/ candidates/ sourcing/ matching/ pipeline/ analytics/ settings/
    layout.tsx            Fonts, metadata, providers
    globals.css           ABN theme tokens (Tailwind/shadcn)
  components/
    ui/                   shadcn/ui primitives (vendored)
    layout/               App shell, sidebar, top bar
    common/               Page header, module placeholder, demo badge, stat card, ...
    brand/                Official logo components
  features/               One folder per module: metadata, queries, domain logic, components
    dashboard/ jobs/ candidates/ sourcing/ matching/ crm/ analytics/ settings/
  lib/
    supabase/             Browser, server and proxy (session refresh) clients
    claude/               Server-only Claude client and configuration
    validation/           Zod schemas: jobs, pipeline stages, shared types
    permissions/          Role → permission policy (admin, recruiter, viewer)
    brand/                Palette tokens and contrast helpers (for tests)
    env.ts, env.server.ts Environment validation (public / server-only)
  config/navigation.ts    Sidebar navigation
  proxy.ts                Next.js proxy (formerly middleware): Supabase session refresh
supabase/                 migrations/, seed.sql, tests/ (Phase 2)
workflows/n8n/            n8n workflow exports (Phase 6)
tests/                    unit/, integration/, e2e/
.claude/                  Claude Code skills and agents for this project
```

## Guardrails built into the foundation

- **No fake functionality.** Modules that are not built show what they will do and in which phase.
- **Demo data** is fictional, anonymous ("Demo profile 01"), visibly badged and covered by tests.
- **No secrets in the browser.** Server-only modules use `import "server-only"`; the build is
  scanned with `npm run check:secrets`.
- **Recruiter control.** `isTransitionAllowed` blocks automated actors from moving matches into
  decision stages (shortlisted, contacted, hired, …).
- **Authorized sourcing only.** No scraping code; sourcing is a placeholder until a licensed or
  approved provider is chosen.

## Phase 1 — what is done and what is not

**Done**
- Next.js 16 app with TypeScript, Tailwind 4, shadcn/ui, ESLint, Vitest, Playwright
- ABN-branded shell: collapsible navy sidebar (icon mode on desktop, sheet on mobile), top bar
  with workspace name, search / notifications / user placeholders
- Dashboard with active vacancies, candidate profiles, new this week, awaiting review, recent
  sourcing activity, recent discoveries and vacancy overview (demo data)
- Empty states for Jobs, Candidates, Sourcing, Matching, Pipeline, Analytics, Settings;
  Pipeline shows the stage model, Settings shows integration status and the role matrix
- Zod environment validation; Supabase browser/server/proxy helpers; server-only Claude client
- Security headers, skip link, focus styles, AA contrast tests, 404 page

**Not done (by design, later phases)**
- Authentication, organizations, roles in the database, migrations, RLS (Phase 2)
- Job, candidate and pipeline CRUD; activities, tasks; global search (Phase 3)
- AI job analysis, candidate normalization and matching (Phase 4)
- Sourcing provider integrations, imports, deduplication (Phase 5)
- n8n weekly automation and notifications (Phase 6)
- Analytics, audit logs, retention, GDPR workflows, monitoring, deployment (Phase 7)

**Known limitations**
- Light theme only; no dark mode.
- The sidebar's collapsed state is stored in a cookie but not read on the server (keeps pages
  static); the sidebar always starts expanded after a reload.
- `NEXT_PUBLIC_*` values are inlined at build time; rebuild after changing them.
- Not yet deployed to a test environment.
