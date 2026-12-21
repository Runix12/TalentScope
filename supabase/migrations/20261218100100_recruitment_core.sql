-- TalentScope Phase 2: core recruitment schema (docs/blueprint.md §5).
--
-- Conventions
-- * UUID primary keys, created_at / updated_at, organization_id on every table.
-- * Child rows reference their parent through (parent_id, organization_id), so a row can
--   never point at data of another organization.
-- * RLS on every table via private.can(organization_id, permission).
-- * Pipeline stage lives on job_matches (candidate–vacancy), never on candidates.
-- * Automated (system) actors cannot move a match into a recruiter-decision stage.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Types (mirror src/lib/validation)
-- ---------------------------------------------------------------------------
create type public.job_status as enum ('draft', 'open', 'paused', 'closed');
create type public.pipeline_stage as enum (
  'discovered', 'to_review', 'shortlisted', 'approved_for_contact', 'contacted',
  'responded', 'interview', 'hired', 'not_interested', 'archived');
create type public.requirement_type as enum ('must', 'nice');
create type public.verification_state as enum ('unverified', 'source_verified', 'recruiter_verified');
create type public.sourcing_run_status as enum ('queued', 'running', 'completed', 'failed', 'cancelled');
create type public.task_status as enum ('open', 'done', 'cancelled');

-- Function groups (blueprint §2.3) and regions are text with checks so the taxonomy can grow.
create or replace function private.is_function_group(value text)
returns boolean language sql immutable set search_path = '' as $$
  select value in ('engineering', 'project_management', 'installation_site', 'commissioning_validation',
                   'sales_business_development', 'operations_production', 'quality_compliance',
                   'management_support')
$$;
create or replace function private.is_region(value text)
returns boolean language sql immutable set search_path = '' as $$
  select value in ('flanders', 'brussels', 'wallonia')
$$;

-- ---------------------------------------------------------------------------
-- Jobs
-- ---------------------------------------------------------------------------
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default private.current_organization_id()
    references public.organizations (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 160),
  function_group text not null check (private.is_function_group(function_group)),
  department text,
  description text check (char_length(description) <= 20000),
  country text not null default 'BE' check (country = 'BE'),
  region text check (region is null or private.is_region(region)),
  location text,
  languages text[] not null default '{}',
  status public.job_status not null default 'draft',
  owner_id uuid references public.profiles (id) on delete set null,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id)
);
create index jobs_organization_status_idx on public.jobs (organization_id, status);
create index jobs_owner_idx on public.jobs (owner_id);

create table public.job_requirements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default private.current_organization_id(),
  job_id uuid not null,
  criterion text not null check (char_length(trim(criterion)) between 2 and 500),
  requirement_type public.requirement_type not null default 'must',
  weight numeric(5, 2) check (weight is null or (weight >= 0 and weight <= 100)),
  evidence_notes text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (job_id, organization_id) references public.jobs (id, organization_id) on delete cascade
);
create index job_requirements_job_idx on public.job_requirements (job_id, sort_order);

-- ---------------------------------------------------------------------------
-- Candidates (one canonical record per person per organization)
-- ---------------------------------------------------------------------------
create table public.candidates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default private.current_organization_id()
    references public.organizations (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 1 and 200),
  headline text,
  current_company text,
  location text,
  region text check (region is null or private.is_region(region)),
  country text,
  profile_summary text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id)
);
create index candidates_organization_idx on public.candidates (organization_id, created_at desc);
create index candidates_region_idx on public.candidates (organization_id, region);
create index candidates_name_trgm_idx on public.candidates using gin (full_name extensions.gin_trgm_ops);
create index candidates_headline_trgm_idx on public.candidates using gin (headline extensions.gin_trgm_ops);

create table public.candidate_sources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default private.current_organization_id(),
  candidate_id uuid not null,
  provider text not null check (char_length(trim(provider)) between 2 and 80),
  source_reference text not null,
  source_url text,
  collected_at timestamptz not null,
  last_checked_at timestamptz,
  -- Permitted use, licence and notice metadata from the provider agreement.
  permitted_use jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  unique (organization_id, provider, source_reference),
  foreign key (candidate_id, organization_id) references public.candidates (id, organization_id) on delete cascade
);
create index candidate_sources_candidate_idx on public.candidate_sources (candidate_id);

-- Facts reference the source that supplied them; deleting a source deletes its facts.
create table public.candidate_experience (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default private.current_organization_id(),
  candidate_id uuid not null,
  source_id uuid,
  employer text,
  title text,
  start_date date,
  end_date date check (end_date is null or start_date is null or end_date >= start_date),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (candidate_id, organization_id) references public.candidates (id, organization_id) on delete cascade,
  foreign key (source_id, organization_id) references public.candidate_sources (id, organization_id) on delete cascade
);
create index candidate_experience_candidate_idx on public.candidate_experience (candidate_id);

create table public.candidate_education (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default private.current_organization_id(),
  candidate_id uuid not null,
  source_id uuid,
  institution text,
  qualification text,
  field text,
  start_date date,
  end_date date check (end_date is null or start_date is null or end_date >= start_date),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (candidate_id, organization_id) references public.candidates (id, organization_id) on delete cascade,
  foreign key (source_id, organization_id) references public.candidate_sources (id, organization_id) on delete cascade
);
create index candidate_education_candidate_idx on public.candidate_education (candidate_id);

create table public.candidate_skills (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default private.current_organization_id(),
  candidate_id uuid not null,
  source_id uuid,
  skill text not null check (char_length(trim(skill)) between 1 and 120),
  evidence text,
  verification_state public.verification_state not null default 'unverified',
  confidence numeric(3, 2) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (candidate_id, organization_id) references public.candidates (id, organization_id) on delete cascade,
  foreign key (source_id, organization_id) references public.candidate_sources (id, organization_id) on delete cascade
);
create index candidate_skills_candidate_idx on public.candidate_skills (candidate_id);
create index candidate_skills_skill_idx on public.candidate_skills (organization_id, lower(skill));

-- ---------------------------------------------------------------------------
-- Candidate–job matches (pipeline lives here)
-- ---------------------------------------------------------------------------
create table public.job_matches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default private.current_organization_id(),
  job_id uuid not null,
  candidate_id uuid not null,
  stage public.pipeline_stage not null default 'discovered',
  owner_id uuid references public.profiles (id) on delete set null,
  score numeric(5, 2) check (score is null or (score >= 0 and score <= 100)),
  score_version text,
  explanation text,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null,
  stage_changed_at timestamptz not null default now(),
  stage_changed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  unique (job_id, candidate_id),
  check (score is null or score_version is not null),
  foreign key (job_id, organization_id) references public.jobs (id, organization_id) on delete cascade,
  foreign key (candidate_id, organization_id) references public.candidates (id, organization_id) on delete cascade
);
create index job_matches_job_stage_idx on public.job_matches (job_id, stage);
create index job_matches_candidate_idx on public.job_matches (candidate_id);
create index job_matches_org_stage_idx on public.job_matches (organization_id, stage);
create index job_matches_score_idx on public.job_matches (job_id, score desc nulls last);

create table public.job_match_stage_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null,
  job_match_id uuid not null,
  from_stage public.pipeline_stage,
  to_stage public.pipeline_stage not null,
  actor_id uuid,
  actor_type text not null check (actor_type in ('user', 'system')),
  created_at timestamptz not null default now(),
  foreign key (job_match_id, organization_id) references public.job_matches (id, organization_id) on delete cascade
);
create index job_match_stage_events_match_idx on public.job_match_stage_events (job_match_id, created_at);

-- Stages only a recruiter may set (mirror RECRUITER_DECISION_STAGES in src/lib/validation/pipeline.ts).
create or replace function private.is_recruiter_decision_stage(stage public.pipeline_stage)
returns boolean language sql immutable set search_path = '' as $$
  select stage in ('shortlisted', 'approved_for_contact', 'contacted', 'interview', 'hired',
                   'not_interested', 'archived')
$$;

create or replace function private.guard_job_match_stage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    if auth.uid() is null and private.is_recruiter_decision_stage(new.stage) then
      raise exception 'Stage "%" requires a recruiter decision; automated actors may only set discovered or to_review', new.stage
        using errcode = '42501';
    end if;
    new.stage_changed_at := now();
    new.stage_changed_by := auth.uid();
  end if;
  return new;
end;
$$;

create trigger job_matches_guard_stage
  before insert or update of stage on public.job_matches
  for each row execute function private.guard_job_match_stage();

create or replace function private.record_job_match_stage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    insert into public.job_match_stage_events (organization_id, job_match_id, from_stage, to_stage, actor_id, actor_type)
    values (new.organization_id, new.id, case when tg_op = 'UPDATE' then old.stage end, new.stage,
            auth.uid(), case when auth.uid() is null then 'system' else 'user' end);
  end if;
  return new;
end;
$$;

create trigger job_matches_record_stage
  after insert or update of stage on public.job_matches
  for each row execute function private.record_job_match_stage();

-- ---------------------------------------------------------------------------
-- AI assessments (written server-side only, with model and prompt versions)
-- ---------------------------------------------------------------------------
create table public.ai_assessments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  entity_type text not null check (entity_type in ('job', 'candidate', 'job_match')),
  entity_id uuid not null,
  assessment_type text not null,
  model text not null,
  prompt_version text not null,
  schema_version text not null,
  output jsonb not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index ai_assessments_entity_idx on public.ai_assessments (organization_id, entity_type, entity_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Sourcing runs and results
-- ---------------------------------------------------------------------------
create table public.sourcing_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default private.current_organization_id(),
  job_id uuid not null,
  source text not null,
  status public.sourcing_run_status not null default 'queued',
  query_config jsonb not null default '{}'::jsonb,
  -- Retries reuse the key so a run is never executed twice.
  idempotency_key text,
  started_at timestamptz,
  completed_at timestamptz,
  profiles_found integer not null default 0 check (profiles_found >= 0),
  new_profiles integer not null default 0 check (new_profiles >= 0),
  duplicates_skipped integer not null default 0 check (duplicates_skipped >= 0),
  errors jsonb not null default '[]'::jsonb,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  unique (organization_id, idempotency_key),
  foreign key (job_id, organization_id) references public.jobs (id, organization_id) on delete cascade
);
create index sourcing_runs_org_status_idx on public.sourcing_runs (organization_id, status, created_at desc);
create index sourcing_runs_job_idx on public.sourcing_runs (job_id, created_at desc);

create table public.sourcing_results (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  sourcing_run_id uuid not null,
  candidate_id uuid,
  result_status text not null check (result_status in ('new', 'duplicate', 'updated', 'skipped', 'error')),
  reason text,
  created_at timestamptz not null default now(),
  foreign key (sourcing_run_id, organization_id) references public.sourcing_runs (id, organization_id) on delete cascade,
  foreign key (candidate_id, organization_id) references public.candidates (id, organization_id) on delete set null (candidate_id)
);
create index sourcing_results_run_idx on public.sourcing_results (sourcing_run_id);

-- ---------------------------------------------------------------------------
-- CRM: activities and tasks
-- ---------------------------------------------------------------------------
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default private.current_organization_id(),
  candidate_id uuid not null,
  job_match_id uuid,
  user_id uuid default auth.uid() references public.profiles (id) on delete set null,
  activity_type text not null check (activity_type in ('note', 'call', 'email', 'message', 'meeting', 'other')),
  notes text check (char_length(notes) <= 10000),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (candidate_id, organization_id) references public.candidates (id, organization_id) on delete cascade,
  foreign key (job_match_id, organization_id) references public.job_matches (id, organization_id) on delete cascade
);
create index activities_candidate_idx on public.activities (candidate_id, occurred_at desc);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default private.current_organization_id(),
  candidate_id uuid not null,
  job_match_id uuid,
  assigned_user_id uuid references public.profiles (id) on delete set null,
  due_date date,
  status public.task_status not null default 'open',
  description text not null check (char_length(trim(description)) between 1 and 2000),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (candidate_id, organization_id) references public.candidates (id, organization_id) on delete cascade,
  foreign key (job_match_id, organization_id) references public.job_matches (id, organization_id) on delete cascade
);
create index tasks_assignee_status_idx on public.tasks (assigned_user_id, status, due_date);
create index tasks_candidate_idx on public.tasks (candidate_id);

-- ---------------------------------------------------------------------------
-- GDPR: legal basis, information notice, objections
-- ---------------------------------------------------------------------------
create table public.consent_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default private.current_organization_id(),
  candidate_id uuid not null,
  purpose text not null,
  legal_basis text not null check (legal_basis in ('consent', 'legitimate_interest', 'contract', 'legal_obligation')),
  information_source text,
  notice_status text not null default 'not_sent' check (notice_status in ('not_sent', 'sent', 'not_required')),
  notice_sent_at timestamptz,
  objection_at timestamptz,
  withdrawal_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (candidate_id, organization_id) references public.candidates (id, organization_id) on delete cascade
);
create index consent_records_candidate_idx on public.consent_records (candidate_id);

-- ---------------------------------------------------------------------------
-- updated_at and audit triggers
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['jobs', 'job_requirements', 'candidates', 'candidate_sources', 'candidate_experience',
                           'candidate_education', 'candidate_skills', 'job_matches', 'sourcing_runs',
                           'activities', 'tasks', 'consent_records']
  loop
    execute format('create trigger %I before update on public.%I for each row execute function private.set_updated_at()',
                   t || '_set_updated_at', t);
  end loop;

  foreach t in array array['jobs', 'job_requirements', 'candidates', 'candidate_sources', 'job_matches',
                           'ai_assessments', 'sourcing_runs', 'tasks', 'consent_records']
  loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function private.audit_row_change()',
                   t || '_audit', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['jobs', 'job_requirements', 'candidates', 'candidate_sources', 'candidate_experience',
                           'candidate_education', 'candidate_skills', 'job_matches', 'job_match_stage_events',
                           'ai_assessments', 'sourcing_runs', 'sourcing_results', 'activities', 'tasks',
                           'consent_records']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end;
$$;

-- Generates read/insert/update/delete policies for a table.
create or replace function private.create_crud_policies(tbl text, read_permission text, write_permission text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  execute format('create policy %I on public.%I for select to authenticated using (private.can(organization_id, %L))',
                 'read with ' || read_permission, tbl, read_permission);
  execute format('create policy %I on public.%I for insert to authenticated with check (private.can(organization_id, %L))',
                 'insert with ' || write_permission, tbl, write_permission);
  execute format('create policy %I on public.%I for update to authenticated using (private.can(organization_id, %L)) with check (private.can(organization_id, %L))',
                 'update with ' || write_permission, tbl, write_permission, write_permission);
  execute format('create policy %I on public.%I for delete to authenticated using (private.can(organization_id, %L))',
                 'delete with ' || write_permission, tbl, write_permission);
end;
$$;

select private.create_crud_policies('jobs', 'jobs:read', 'jobs:write');
select private.create_crud_policies('job_requirements', 'jobs:read', 'jobs:write');
select private.create_crud_policies('candidates', 'candidates:read', 'candidates:write');
select private.create_crud_policies('candidate_sources', 'candidates:read', 'candidates:write');
select private.create_crud_policies('candidate_experience', 'candidates:read', 'candidates:write');
select private.create_crud_policies('candidate_education', 'candidates:read', 'candidates:write');
select private.create_crud_policies('candidate_skills', 'candidates:read', 'candidates:write');
select private.create_crud_policies('job_matches', 'candidates:read', 'pipeline:update');
select private.create_crud_policies('activities', 'candidates:read', 'activities:write');
select private.create_crud_policies('tasks', 'candidates:read', 'activities:write');
select private.create_crud_policies('consent_records', 'candidates:read', 'candidates:write');
select private.create_crud_policies('sourcing_runs', 'jobs:read', 'sourcing:run');

drop function private.create_crud_policies(text, text, text);

-- Read-only for members; written by triggers or server-side jobs (service role).
create policy "read stage events" on public.job_match_stage_events
  for select to authenticated using (private.can(organization_id, 'candidates:read'));
create policy "read sourcing results" on public.sourcing_results
  for select to authenticated using (private.can(organization_id, 'jobs:read'));
create policy "read ai assessments" on public.ai_assessments
  for select to authenticated using (private.can(organization_id, 'candidates:read'));
revoke insert, update, delete on public.job_match_stage_events, public.sourcing_results, public.ai_assessments
  from authenticated;

-- Ownership and audit columns cannot be rewritten by clients. A column-level REVOKE has
-- no effect while a table-level UPDATE grant exists, so replace the table grant with a
-- column list that leaves out the protected columns.
do $$
declare
  t text;
  cols text;
begin
  foreach t in array array['jobs', 'job_requirements', 'candidates', 'candidate_sources', 'candidate_experience',
                           'candidate_education', 'candidate_skills', 'job_matches', 'sourcing_runs',
                           'activities', 'tasks', 'consent_records']
  loop
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
    from information_schema.columns
    where table_schema = 'public' and table_name = t
      and column_name not in ('id', 'organization_id', 'created_by', 'created_at', 'updated_at',
                              'stage_changed_at', 'stage_changed_by', 'user_id');
    execute format('revoke update on public.%I from authenticated', t);
    execute format('grant update (%s) on public.%I to authenticated', cols, t);
  end loop;
end;
$$;
