---
name: architecture
description: Apply TalentScope's architecture, modularity and technical conventions. Use when adding a feature, route, module, integration or shared component, or when deciding where code belongs.
---

# TalentScope architecture

Read `CLAUDE.md` and `docs/blueprint.md` §4 and §10 first.

## Where code goes
- `src/app/` — routes only (App Router). Pages compose features; no business logic.
- `src/features/<module>/` — module code: `module.ts` (metadata), `queries.ts` (server data access, `server-only`), pure domain functions (e.g. `metrics.ts`), `components/`.
- `src/components/ui/` — vendored shadcn/ui primitives. `src/components/common|layout|brand/` — shared app components.
- `src/lib/supabase` — clients (browser, server, proxy). `src/lib/claude` — server-only AI client and prompt versions. `src/lib/validation` — Zod schemas shared by UI, server and AI output. `src/lib/permissions` — role policy.
- `src/config/` — static app configuration (navigation).

## Rules
- Business logic lives in pure, tested functions, not in components.
- Privileged work runs server-side (`import "server-only"`). Secrets never reach client components.
- Provider-specific sourcing code sits behind a source adapter interface (Phase 5).
- Long-running work runs as background jobs / n8n workflows; make them idempotent.
- Next.js 16 with Cache Components: request-time data needs `await connection()` (or cookies/headers) inside `<Suspense>`. Check `node_modules/next/dist/docs/` before using an API.
- Styling: theme tokens only (see `docs/design-tokens.md`); no ad-hoc hex values.
