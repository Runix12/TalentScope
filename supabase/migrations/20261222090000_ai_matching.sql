-- AI analysis and matching (Phase 4)
--
-- * Match scores and explanations come only from the server-side AI pipeline
--   (service role). Signed-in clients cannot write or forge them.
-- * Every assessment stores a fingerprint of its input, so the app can show
--   when the underlying data changed after the assessment (freshness).
-- * Vacancies keep recruiter-approved sourcing terms (title variants,
--   industry terms) with who approved them and when.

-- ---------------------------------------------------------------------------
-- Job matches: score columns are server-only
-- ---------------------------------------------------------------------------
do $$
declare
  cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'job_matches'
    and column_name not in ('id', 'organization_id', 'created_by', 'created_at', 'updated_at',
                            'stage_changed_at', 'stage_changed_by', 'user_id',
                            'score', 'score_version', 'explanation', 'reviewed_at', 'reviewed_by');
  execute 'revoke update on public.job_matches from authenticated';
  execute format('grant update (%s) on public.job_matches to authenticated', cols);
end;
$$;

-- Inserts by signed-in users never carry a score (column grants do not cover INSERT).
create or replace function private.strip_client_score()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.score := null;
      new.score_version := null;
      new.explanation := null;
    else
      new.score := old.score;
      new.score_version := old.score_version;
      new.explanation := old.explanation;
    end if;
  end if;
  return new;
end;
$$;

create trigger job_matches_strip_client_score
  before insert or update on public.job_matches
  for each row execute function private.strip_client_score();

-- ---------------------------------------------------------------------------
-- AI assessments: input fingerprint and allowed types
-- ---------------------------------------------------------------------------
alter table public.ai_assessments
  add column input_hash text check (input_hash is null or input_hash ~ '^[0-9a-f]{64}$'),
  add constraint ai_assessments_type_check
    check (assessment_type in ('job_analysis', 'match_assessment', 'candidate_profile'));

-- The entity must belong to the same organization (entity_id is polymorphic).
create or replace function private.guard_ai_assessment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  found boolean;
begin
  if new.entity_type = 'job' then
    select exists (select 1 from public.jobs where id = new.entity_id and organization_id = new.organization_id) into found;
  elsif new.entity_type = 'job_match' then
    select exists (select 1 from public.job_matches where id = new.entity_id and organization_id = new.organization_id) into found;
  else
    select exists (select 1 from public.candidates where id = new.entity_id and organization_id = new.organization_id) into found;
  end if;
  if not found then
    raise exception 'AI assessment target not found in this organization' using errcode = '23503';
  end if;
  if new.created_by is not null and not exists (
    select 1 from public.profiles where id = new.created_by and organization_id = new.organization_id
  ) then
    raise exception 'AI assessment requester is not a member of this organization' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger ai_assessments_guard
  before insert on public.ai_assessments
  for each row execute function private.guard_ai_assessment();

-- Assessments are an audit record: never edited after they are written.
create or replace function private.forbid_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'This record cannot be changed' using errcode = '42501';
end;
$$;

create trigger ai_assessments_immutable
  before update on public.ai_assessments
  for each row execute function private.forbid_update();

-- Assessments of a deleted match or job go with it (no orphaned personal data).
create or replace function private.delete_ai_assessments()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.ai_assessments
  where organization_id = old.organization_id and entity_id = old.id and entity_type = tg_argv[0];
  return old;
end;
$$;

create trigger job_matches_delete_ai_assessments
  after delete on public.job_matches
  for each row execute function private.delete_ai_assessments('job_match');
create trigger jobs_delete_ai_assessments
  after delete on public.jobs
  for each row execute function private.delete_ai_assessments('job');
create trigger candidates_delete_ai_assessments
  after delete on public.candidates
  for each row execute function private.delete_ai_assessments('candidate');

-- ---------------------------------------------------------------------------
-- Recruiter-approved sourcing terms on vacancies
-- ---------------------------------------------------------------------------
alter table public.jobs
  add column sourcing_keywords text[] not null default '{}'
    check (cardinality(sourcing_keywords) <= 60),
  add column sourcing_profile_approved_at timestamptz,
  add column sourcing_profile_approved_by uuid references public.profiles (id) on delete set null;

grant update (sourcing_keywords) on public.jobs to authenticated;

create or replace function private.stamp_sourcing_approval()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    if new.sourcing_keywords is distinct from old.sourcing_keywords then
      new.sourcing_profile_approved_at := now();
      new.sourcing_profile_approved_by := auth.uid();
    else
      new.sourcing_profile_approved_at := old.sourcing_profile_approved_at;
      new.sourcing_profile_approved_by := old.sourcing_profile_approved_by;
    end if;
  end if;
  return new;
end;
$$;

create trigger jobs_stamp_sourcing_approval
  before update on public.jobs
  for each row execute function private.stamp_sourcing_approval();
