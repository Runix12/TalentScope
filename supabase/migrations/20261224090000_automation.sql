-- TalentScope Phase 6: weekly automation (n8n) settings and run log.
--
-- * automation_settings: one row per organization. Admins (integrations:manage)
--   switch the weekly run on or off and set its limits. Nothing runs until an
--   admin enables it.
-- * automation_runs: an append-only log of every weekly or manual run. Runs are
--   written only by the server (service role), so the log cannot be forged or
--   rewritten from a browser. A run key per organization makes a scheduled run
--   idempotent: the same ISO week is never processed twice.
-- * Summaries hold counts only, never candidate names or contact details.

-- ---------------------------------------------------------------------------
-- automation_settings
-- ---------------------------------------------------------------------------
create table public.automation_settings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique default private.current_organization_id()
    references public.organizations (id) on delete cascade,
  weekly_enabled boolean not null default false,
  ai_matching_enabled boolean not null default true,
  max_assessments_per_run integer not null default 25
    check (max_assessments_per_run between 0 and 200),
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function private.stamp_automation_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.organization_id <> old.organization_id then
    raise exception 'The organization of automation settings cannot be changed' using errcode = '42501';
  end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;

create trigger automation_settings_stamp
  before insert or update on public.automation_settings
  for each row execute function private.stamp_automation_settings();

create trigger automation_settings_audit
  after insert or update or delete on public.automation_settings
  for each row execute function private.audit_row_change();

alter table public.automation_settings enable row level security;
revoke all on public.automation_settings from anon;

create policy "read automation settings" on public.automation_settings
  for select to authenticated using (private.can(organization_id, 'reports:read'));
create policy "insert with integrations:manage" on public.automation_settings
  for insert to authenticated with check (private.can(organization_id, 'integrations:manage'));
create policy "update with integrations:manage" on public.automation_settings
  for update to authenticated
  using (private.can(organization_id, 'integrations:manage'))
  with check (private.can(organization_id, 'integrations:manage'));

revoke insert, update, delete on public.automation_settings from authenticated;
grant insert (weekly_enabled, ai_matching_enabled, max_assessments_per_run)
  on public.automation_settings to authenticated;
grant update (weekly_enabled, ai_matching_enabled, max_assessments_per_run)
  on public.automation_settings to authenticated;

-- ---------------------------------------------------------------------------
-- automation_runs
-- ---------------------------------------------------------------------------
create table public.automation_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  trigger text not null check (trigger in ('schedule', 'manual')),
  -- "weekly:2026-W52" for scheduled runs, "manual:<uuid>" for manual runs.
  run_key text not null check (run_key ~ '^(weekly:[0-9]{4}-W[0-9]{2}|manual:[0-9a-f-]{36})$'),
  status text not null default 'running' check (status in ('running', 'completed', 'failed', 'skipped')),
  -- Step progress and counters, so an interrupted run continues where it stopped.
  state jsonb not null default '{}'::jsonb check (jsonb_typeof(state) = 'object'),
  -- Counts only: never names or contact details.
  summary jsonb check (summary is null or jsonb_typeof(summary) = 'object'),
  errors jsonb not null default '[]'::jsonb check (jsonb_typeof(errors) = 'array'),
  requested_by uuid references public.profiles (id) on delete set null,
  started_at timestamptz not null default now(),
  -- A worker holds a run while its heartbeat is recent; a stale heartbeat can be taken over.
  heartbeat_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, run_key),
  constraint automation_runs_completed_state
    check ((status = 'running') = (completed_at is null))
);
create index automation_runs_org_started_idx on public.automation_runs (organization_id, started_at desc);
create index automation_runs_running_idx on public.automation_runs (status) where status = 'running';

create trigger automation_runs_set_updated_at
  before update on public.automation_runs
  for each row execute function private.set_updated_at();

create or replace function private.guard_automation_run()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (new.organization_id <> old.organization_id or new.run_key <> old.run_key
                           or new.trigger <> old.trigger) then
    raise exception 'Automation run identity fields cannot be changed' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and old.status <> 'running' and new.status is distinct from old.status then
    raise exception 'A finished automation run cannot be reopened' using errcode = '42501';
  end if;
  if new.requested_by is not null and not exists (
    select 1 from public.profiles where id = new.requested_by and organization_id = new.organization_id
  ) then
    raise exception 'Automation run requester is not a member of this organization' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger automation_runs_guard
  before insert or update on public.automation_runs
  for each row execute function private.guard_automation_run();

create trigger automation_runs_audit
  after insert or update of status or delete on public.automation_runs
  for each row execute function private.audit_row_change();

alter table public.automation_runs enable row level security;
revoke all on public.automation_runs from anon;

create policy "read automation runs" on public.automation_runs
  for select to authenticated using (private.can(organization_id, 'reports:read'));

-- Written by the server only.
revoke insert, update, delete on public.automation_runs from authenticated;
