# CLAUDE.md — TalentScope

## Project
TalentScope is an AI-powered recruitment intelligence platform for cleanroom technology and high-tech manufacturing in Belgium, built as an internal tool for ABN Cleanroom Technology NV. It is a complete recruitment CRM with sourcing, candidate management, explainable matching and reporting.

The full product specification is in `docs/blueprint.md` (source: `docs/TalentScope_Project_Blueprint_Belgium.docx`). Read it before significant work. The current phase prompt is in `docs/phase-1-prompt.md`.

## Stack
- Next.js App Router and TypeScript
- Tailwind CSS and shadcn/ui
- Supabase PostgreSQL and Supabase Auth
- Anthropic Claude API for structured AI analysis
- n8n for scheduled workflow orchestration
- Zod for validation
- Git for version control

Use stable, compatible package versions. Verify current official documentation before relying on specific APIs.

## Brand (ABN Cleanroom Technology)
The UI follows the ABN Cleanroom Technology house style. Details in `docs/brand.md`.
- Colors only from the ABN palette; map them to Tailwind/shadcn theme tokens, not ad-hoc hex values in components.
- Headings: Montserrat (400/600). Body: Inter (300/400). Load via `next/font/google`.
- Logo: use `public/brand/logo-color.svg` as-is on light backgrounds. Never recolor, stretch or redraw it.
- Navy sidebar, light content area (`#F5F9FA`), teal accents; gradient only for hero/empty-state headers.
- Tone: professional, precise, solution-focused.

## Architecture
- Keep frontend, business logic, integrations and AI services modular.
- PostgreSQL is the source of truth.
- Use server-side functions for privileged operations.
- Keep provider-specific code behind source adapters.
- Use background jobs for long-running tasks.
- Make workflows retry-safe and idempotent where possible.

## Data model
- Maintain one canonical candidate record per person within an organization.
- Model candidate-to-job matches as a separate many-to-many relationship.
- Pipeline stage belongs to the candidate–job match, not to the candidate.
- Store source provenance and collection timestamps.
- Store AI assessments separately with model and prompt versions.
- Use migrations for every schema change.

## AI rules
- Validate structured AI outputs against schemas.
- Never invent candidate facts.
- Mark missing information as unknown.
- Show evidence and uncertainty for every match.
- Do not use protected or sensitive traits for candidate scoring.
- Never autonomously reject, shortlist or hire candidates.
- Require recruiter review for consequential recruitment actions.

## Sourcing rules
- Use official APIs, approved integrations and licensed data providers.
- Do not build unauthorized LinkedIn scraping or access-control bypasses.
- Respect provider terms, rate limits and data-use restrictions.
- Preserve provenance and support source-level deletion/update requests.

## Security and privacy
- Never expose secret keys in frontend code.
- Enforce authorization on the server and through Supabase RLS.
- Test cross-organization data isolation.
- Apply least privilege, audit logging and data retention controls.
- Design for GDPR and assess EU AI Act obligations before production use.

## Development workflow
1. Inspect the existing code before changing it.
2. Explain the implementation plan for significant changes.
3. Implement in small, testable increments.
4. Add or update tests.
5. Run type checks, linting and relevant tests.
6. Report what was tested and what remains incomplete.
7. Never claim a feature works without verifying it.

## MVP order
1. Foundation and application shell.
2. Authentication and database.
3. Job and candidate management.
4. CRM pipeline.
5. AI analysis and matching.
6. Authorized sourcing integrations.
7. n8n weekly automation.
8. Analytics, hardening and production readiness.
