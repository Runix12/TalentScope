---
name: database-management
description: Create and review Supabase/PostgreSQL schema changes, migrations, indexes, constraints and RLS policies for TalentScope. Use for any change under supabase/ or any new table, column or policy.
---

# Database management

Source of truth: `docs/blueprint.md` §5 (tables, relationships, requirements).

## Checklist for every change
1. Write a new migration in `supabase/migrations/` (`YYYYMMDDHHMMSS_description.sql`). Never edit an applied migration.
2. UUID primary keys, foreign keys, `created_at` / `updated_at` timestamps.
3. Every table carries `organization_id` (directly or via its parent) and has RLS enabled.
4. Policies check organization membership and role (admin / recruiter / viewer) — mirror `src/lib/permissions`.
5. Indexes for organization_id, job status, candidate location/name search, match score, sourcing run status.
6. Unique constraints for source references per organization (deduplication).
7. Pipeline stage lives on `job_matches`, not on `candidates`.
8. AI output goes to `ai_assessments` with model, prompt_version and schema_version.
9. Add RLS tests in `supabase/tests/` proving cross-organization isolation.
10. Update `supabase/seed.sql` with fictional data only.
