-- Recruitment CRM integrity (Phase 3)
--
-- * Who-did-it columns are set by the database for signed-in users, so a client
--   cannot attribute an activity, task or review to someone else.
-- * Activities and tasks can only point at a job match of the same candidate.
-- * Assignees and owners must be members of the same organization.
-- * Consent records follow basic GDPR bookkeeping rules.

-- ---------------------------------------------------------------------------
-- Same-organization members for owner/assignee columns
-- ---------------------------------------------------------------------------
create or replace function private.assert_same_org_member(profile_id uuid, org_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if profile_id is not null and not exists (
    select 1 from public.profiles p where p.id = profile_id and p.organization_id = org_id
  ) then
    raise exception 'The selected person is not a member of this organization' using errcode = '23503';
  end if;
end;
$$;

create or replace function private.assert_match_of_candidate(match_id uuid, cand_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if match_id is not null and not exists (
    select 1 from public.job_matches m where m.id = match_id and m.candidate_id = cand_id
  ) then
    raise exception 'The vacancy link belongs to another candidate' using errcode = '23503';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Activities: author is the signed-in user
-- ---------------------------------------------------------------------------
create or replace function private.guard_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and auth.uid() is not null then
    new.user_id := auth.uid();
  end if;
  perform private.assert_match_of_candidate(new.job_match_id, new.candidate_id);
  return new;
end;
$$;

create trigger activities_guard
  before insert or update on public.activities
  for each row execute function private.guard_activity();

-- ---------------------------------------------------------------------------
-- Tasks: creator is the signed-in user; assignee in the same organization
-- ---------------------------------------------------------------------------
create or replace function private.guard_task()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and auth.uid() is not null then
    new.created_by := auth.uid();
  end if;
  perform private.assert_same_org_member(new.assigned_user_id, new.organization_id);
  perform private.assert_match_of_candidate(new.job_match_id, new.candidate_id);
  return new;
end;
$$;

create trigger tasks_guard
  before insert or update on public.tasks
  for each row execute function private.guard_task();

-- ---------------------------------------------------------------------------
-- Job matches: owner in the same organization; review recorded by the database
-- ---------------------------------------------------------------------------
create or replace function private.guard_job_match_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_same_org_member(new.owner_id, new.organization_id);
  if auth.uid() is not null then
    -- A recruiter moving a match out of discovery/review has reviewed it.
    if (tg_op = 'INSERT' or new.stage is distinct from old.stage)
       and new.stage not in ('discovered', 'to_review') then
      new.reviewed_at := now();
      new.reviewed_by := auth.uid();
    elsif tg_op = 'UPDATE' then
      new.reviewed_at := old.reviewed_at;
      new.reviewed_by := old.reviewed_by;
    else
      new.reviewed_at := null;
      new.reviewed_by := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger job_matches_guard_review
  before insert or update on public.job_matches
  for each row execute function private.guard_job_match_review();

-- ---------------------------------------------------------------------------
-- Consent bookkeeping
-- ---------------------------------------------------------------------------
alter table public.consent_records
  add constraint consent_records_purpose_length check (char_length(trim(purpose)) between 1 and 300),
  add constraint consent_records_source_length check (information_source is null or char_length(information_source) <= 300),
  add constraint consent_records_notice_sent_has_date check (notice_status <> 'sent' or notice_sent_at is not null),
  add constraint consent_records_withdrawal_needs_consent check (withdrawal_at is null or legal_basis = 'consent');
