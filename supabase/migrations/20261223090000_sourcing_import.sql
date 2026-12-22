-- TalentScope Phase 5: sourcing runs as a controlled, auditable import path.
--
-- * A recruiter (sourcing:run) creates a run; its status, counts, errors and
--   timestamps are written only by the server (service role), so a run log
--   cannot be forged or rewritten from a browser.
-- * Runs and their results are kept as evidence: clients cannot delete them.
-- * Results record the input row and a "needs_review" status for possible
--   duplicates that a recruiter must check before anything is created.

-- ---------------------------------------------------------------------------
-- sourcing_runs: clients only create queued runs
-- ---------------------------------------------------------------------------
create or replace function private.sanitize_client_sourcing_run()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    new.status := 'queued';
    new.started_at := null;
    new.completed_at := null;
    new.profiles_found := 0;
    new.new_profiles := 0;
    new.duplicates_skipped := 0;
    new.errors := '[]'::jsonb;
    new.created_by := auth.uid();
  end if;
  return new;
end;
$$;

create trigger sourcing_runs_sanitize_client_insert
  before insert on public.sourcing_runs
  for each row execute function private.sanitize_client_sourcing_run();

revoke update, delete on public.sourcing_runs from authenticated;
drop policy if exists "update with sourcing:run" on public.sourcing_runs;
drop policy if exists "delete with sourcing:run" on public.sourcing_runs;

alter table public.sourcing_runs
  add constraint sourcing_runs_source_length check (char_length(trim(source)) between 2 and 80),
  add constraint sourcing_runs_completed_has_start check (completed_at is null or started_at is not null);

-- ---------------------------------------------------------------------------
-- sourcing_results: input row and review status
-- ---------------------------------------------------------------------------
alter table public.sourcing_results
  add column row_number integer check (row_number is null or row_number > 0);

alter table public.sourcing_results drop constraint sourcing_results_result_status_check;
alter table public.sourcing_results
  add constraint sourcing_results_result_status_check
    check (result_status in ('new', 'duplicate', 'updated', 'needs_review', 'skipped', 'error')),
  add constraint sourcing_results_reason_length check (reason is null or char_length(reason) <= 1000);

create index sourcing_results_candidate_idx on public.sourcing_results (candidate_id);
