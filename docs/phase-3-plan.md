# Recommended Phase 3 plan — Recruitment CRM

> **Status: implemented** on the Phase 2 branch (see README, "Phase 3 — what is done and what is
> not"). Decisions taken: manual candidate entry only (no CV upload yet); a vacancy requires only
> title and function group.

Goal (blueprint §11): recruiters can create and edit jobs and candidates, link candidates to jobs
and manage pipeline stages. The tables, RLS and safeguards already exist (Phase 2); Phase 3 builds
the screens and server logic on top of them.

## 0. Decisions needed first
1. Which job fields are required when a vacancy is created (the schema only requires title and
   function group).
2. Candidate data entry in this phase: manual entry only, or also CV upload (CV upload means file
   storage, which must follow the 6-month retention rule).

## 1. Jobs
- List with filters (status, function group, region), detail page, create/edit form.
- Status changes draft → open → paused → closed; requirements (must / nice) with weights.
- Zod schemas in `src/lib/validation/job.ts`; server actions re-check `jobs:write`.

## 2. Candidates
- List with search (trigram indexes exist), detail page with experience, education, skills and
  **source provenance** (`candidate_sources`) visible on every profile.
- Manual create/edit with provenance "manual_entry"; unknown facts stay empty and are shown as
  "Unknown", never guessed.
- Duplicate warning on create (same e-mail / name + company), not automatic merging.

## 3. Pipeline and activities
- Link a candidate to one or more jobs (`job_matches`); board or table per job with stages.
- Stage changes by recruiters only (database guard already blocks automated actors); stage
  history from `job_match_stage_events`.
- Notes, calls, e-mails as activities; tasks with due dates and assignee.
- Consent / information-notice status per candidate (`consent_records`).

## 4. Dashboard and search
- Replace the demo queries in `src/features/dashboard/queries.ts` with organization-scoped
  queries; keep the badged demo only for an empty workspace.
- Global search in the top bar (jobs and candidates).

## 5. Tests
- Unit tests for schemas and stage transitions; pgTAP tests for any new policy or function;
  signed-in Playwright flows for create job → add candidate → link → move stage → log activity.
