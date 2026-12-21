-- TalentScope Phase 2: tenancy, users, roles, invitations and audit log.
--
-- Access model
-- * Invite-only. A Supabase Auth user (Microsoft / Entra ID sign-in) gets access only
--   when a pending invitation for their e-mail exists; a trigger then creates their profile.
-- * One organization per user. Every business table carries organization_id and is
--   protected by row level security (RLS).
-- * Roles: admin, recruiter, viewer. Permissions mirror src/lib/permissions/index.ts.
-- * The first organization and its first admin are created once with
--   private.bootstrap_organization(name, admin_email), run as the database owner.

create extension if not exists citext with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'recruiter', 'viewer');

-- ---------------------------------------------------------------------------
-- Shared trigger: updated_at
-- ---------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Organizations
-- ---------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 160),
  -- Candidate data retention, counted from the last contact (see public.candidate_retention).
  candidate_retention_months smallint not null default 6
    check (candidate_retention_months between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on column public.organizations.candidate_retention_months is
  'Retention period for candidate (contact) data in months after the last contact. ABN policy: 6 months.';

create trigger organizations_set_updated_at
  before update on public.organizations
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user with access)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete restrict,
  email extensions.citext not null,
  full_name text,
  role public.app_role not null default 'viewer',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id)
);
create index profiles_organization_id_idx on public.profiles (organization_id);
create unique index profiles_organization_email_key on public.profiles (organization_id, email);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Invitations
-- ---------------------------------------------------------------------------
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email extensions.citext not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role public.app_role not null default 'viewer',
  invited_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  revoked_at timestamptz
);
create index invitations_organization_id_idx on public.invitations (organization_id);
-- At most one open invitation per e-mail address (one organization per user).
create unique index invitations_open_email_key on public.invitations (email)
  where accepted_at is null and revoked_at is null;

-- ---------------------------------------------------------------------------
-- Audit log (append-only; written by security-definer triggers and functions)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid references public.organizations (id) on delete cascade,
  actor_id uuid,
  actor_type text not null check (actor_type in ('user', 'system')),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  -- Never store personal data values here: only identifiers and changed column names.
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_organization_created_idx on public.audit_logs (organization_id, created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);

-- ---------------------------------------------------------------------------
-- Session helpers (security definer: read profiles without recursive RLS)
-- ---------------------------------------------------------------------------
create or replace function private.current_organization_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.organization_id
  from public.profiles p
  where p.id = auth.uid() and p.is_active
$$;

create or replace function private.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = auth.uid() and p.is_active
$$;

-- Mirrors ROLE_PERMISSIONS in src/lib/permissions/index.ts. Keep both in sync
-- (tests/unit/permissions-sql-sync.test.ts checks this).
create or replace function private.role_has_permission(role public.app_role, permission text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case role
    when 'admin' then permission = any (array[
      'workspace:manage', 'users:manage', 'integrations:manage', 'retention:manage',
      'jobs:read', 'jobs:write', 'candidates:read', 'candidates:write',
      'pipeline:update', 'activities:write', 'sourcing:run', 'reports:read', 'audit:read'])
    when 'recruiter' then permission = any (array[
      'jobs:read', 'jobs:write', 'candidates:read', 'candidates:write',
      'pipeline:update', 'activities:write', 'sourcing:run', 'reports:read'])
    when 'viewer' then permission = any (array['jobs:read', 'candidates:read', 'reports:read'])
    else false
  end
$$;

create or replace function private.has_permission(permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.role_has_permission(private.current_app_role(), permission), false)
$$;

-- True when the row belongs to the caller's organization and the caller holds `permission`.
create or replace function private.can(row_organization_id uuid, permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select row_organization_id is not null
     and row_organization_id = private.current_organization_id()
     and private.has_permission(permission)
$$;

grant execute on function
  private.current_organization_id(),
  private.current_app_role(),
  private.role_has_permission(public.app_role, text),
  private.has_permission(text),
  private.can(uuid, text)
to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Audit trigger (generic). Records changed column names, never values.
-- ---------------------------------------------------------------------------
create or replace function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data jsonb := to_jsonb(coalesce(new, old));
  changed text[];
begin
  if tg_op = 'UPDATE' then
    select array_agg(key order by key) into changed
    from jsonb_each(to_jsonb(new)) n
    where n.key not in ('updated_at')
      and n.value is distinct from (to_jsonb(old) -> n.key);
    if changed is null then
      return new;
    end if;
  end if;

  insert into public.audit_logs (organization_id, actor_id, actor_type, action, entity_type, entity_id, metadata)
  values (
    coalesce((row_data ->> 'organization_id')::uuid,
             case when tg_table_name = 'organizations' then (row_data ->> 'id')::uuid end),
    auth.uid(),
    case when auth.uid() is null then 'system' else 'user' end,
    lower(tg_op),
    tg_table_name,
    (row_data ->> 'id')::uuid,
    case when changed is null then '{}'::jsonb else jsonb_build_object('changed_columns', to_jsonb(changed)) end
  );
  return coalesce(new, old);
end;
$$;

create trigger organizations_audit after insert or update or delete on public.organizations
  for each row execute function private.audit_row_change();
create trigger profiles_audit after insert or update or delete on public.profiles
  for each row execute function private.audit_row_change();
create trigger invitations_audit after insert or update or delete on public.invitations
  for each row execute function private.audit_row_change();

-- ---------------------------------------------------------------------------
-- Profile safety: keep at least one active admin; users cannot change their own role.
-- ---------------------------------------------------------------------------
create or replace function private.protect_profiles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.id <> old.id or new.organization_id <> old.organization_id or new.email <> old.email then
      raise exception 'Profile identity fields cannot be changed' using errcode = '42501';
    end if;
    if auth.uid() is not null and new.id = auth.uid()
       and (new.role <> old.role or new.is_active <> old.is_active) then
      raise exception 'You cannot change your own role or status' using errcode = '42501';
    end if;
  end if;

  if (tg_op = 'DELETE' and old.role = 'admin' and old.is_active)
     or (tg_op = 'UPDATE' and old.role = 'admin' and old.is_active
         and (new.role <> 'admin' or not new.is_active)) then
    if not exists (
      select 1 from public.profiles p
      where p.organization_id = old.organization_id
        and p.id <> old.id and p.role = 'admin' and p.is_active
    ) then
      raise exception 'An organization must keep at least one active admin' using errcode = '23514';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

create trigger profiles_protect
  before update or delete on public.profiles
  for each row execute function private.protect_profiles();

-- ---------------------------------------------------------------------------
-- New auth user -> profile, when a valid invitation exists.
-- ---------------------------------------------------------------------------
create or replace function private.accept_invitation_for(user_id uuid, user_email text, user_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite public.invitations%rowtype;
begin
  if exists (select 1 from public.profiles where id = user_id) then
    return (select organization_id from public.profiles where id = user_id);
  end if;

  -- Invitations are matched by e-mail, so the address must be verified (Microsoft
  -- sign-in and confirmed e-mail sign-ups set email_confirmed_at). Otherwise anyone
  -- could register an invited address they do not own.
  if not exists (select 1 from auth.users u where u.id = user_id and u.email_confirmed_at is not null) then
    return null;
  end if;

  select * into invite
  from public.invitations i
  -- Explicit operator: with search_path = '' a bare "=" would fall back to
  -- case-sensitive text equality instead of the citext operator.
  where i.email operator(extensions.=) user_email::extensions.citext
    and i.accepted_at is null
    and i.revoked_at is null
    and i.expires_at > now()
  order by i.created_at desc
  limit 1;

  if not found then
    return null;
  end if;

  insert into public.profiles (id, organization_id, email, full_name, role)
  values (user_id, invite.organization_id, user_email, nullif(trim(user_name), ''), invite.role);

  update public.invitations set accepted_at = now() where id = invite.id;
  return invite.organization_id;
end;
$$;
revoke all on function private.accept_invitation_for(uuid, text, text) from public;

create or replace function private.handle_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is not null then
    perform private.accept_invitation_for(
      new.id,
      new.email,
      coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')
    );
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_auth_user();

-- An e-mail confirmed after sign-up can still pick up its invitation.
create trigger on_auth_user_email_confirmed
  after update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function private.handle_auth_user();

-- Lets a signed-in user without a profile retry (e.g. invited after first sign-in).
create or replace function public.claim_invitation()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  u auth.users%rowtype;
begin
  select * into u from auth.users where id = auth.uid();
  if not found or u.email is null then
    return null;
  end if;
  return private.accept_invitation_for(
    u.id, u.email,
    coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'));
end;
$$;
revoke all on function public.claim_invitation() from public, anon;
grant execute on function public.claim_invitation() to authenticated;

-- ---------------------------------------------------------------------------
-- One-time bootstrap: first organization + first admin. Database owner only.
-- Usage (SQL editor / psql, never committed with a real address):
--   select private.bootstrap_organization('ABN Cleanroom Technology', '<admin e-mail>');
-- ---------------------------------------------------------------------------
create or replace function private.bootstrap_organization(org_name text, admin_email text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  org_id uuid;
  existing auth.users%rowtype;
begin
  if exists (select 1 from public.organizations) then
    raise exception 'An organization already exists; invite users from Settings instead';
  end if;

  insert into public.organizations (name) values (org_name) returning id into org_id;
  insert into public.invitations (organization_id, email, role, expires_at)
  values (org_id, admin_email, 'admin', now() + interval '30 days');

  -- If the admin has already signed in once, attach the profile immediately.
  select * into existing from auth.users where email = lower(admin_email) limit 1;
  if found then
    perform private.accept_invitation_for(
      existing.id, existing.email,
      coalesce(existing.raw_user_meta_data ->> 'full_name', existing.raw_user_meta_data ->> 'name'));
  end if;

  return org_id;
end;
$$;
revoke all on function private.bootstrap_organization(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.invitations enable row level security;
alter table public.audit_logs enable row level security;

revoke all on public.organizations, public.profiles, public.invitations, public.audit_logs from anon;

create policy "members read their organization" on public.organizations
  for select to authenticated using (id = private.current_organization_id());
create policy "admins update their organization" on public.organizations
  for update to authenticated
  using (private.can(id, 'workspace:manage'))
  with check (private.can(id, 'workspace:manage'));

create policy "members read profiles in their organization" on public.profiles
  for select to authenticated
  using (id = auth.uid() or organization_id = private.current_organization_id());
create policy "admins update profiles" on public.profiles
  for update to authenticated
  using (private.can(organization_id, 'users:manage'))
  with check (private.can(organization_id, 'users:manage'));

create policy "admins read invitations" on public.invitations
  for select to authenticated using (private.can(organization_id, 'users:manage'));
create policy "admins create invitations" on public.invitations
  for insert to authenticated with check (private.can(organization_id, 'users:manage'));
create policy "admins update invitations" on public.invitations
  for update to authenticated
  using (private.can(organization_id, 'users:manage'))
  with check (private.can(organization_id, 'users:manage'));

create policy "auditors read audit logs" on public.audit_logs
  for select to authenticated using (private.can(organization_id, 'audit:read'));

-- Column-level hardening: members can only write the columns the UI needs.
revoke insert, update, delete on public.organizations from authenticated;
grant update (name, candidate_retention_months) on public.organizations to authenticated;
revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, role, is_active) on public.profiles to authenticated;
revoke update, delete on public.invitations from authenticated;
grant update (revoked_at) on public.invitations to authenticated;
revoke insert, update, delete on public.audit_logs from authenticated;

-- Default organization for inserts by members.
alter table public.invitations alter column organization_id set default private.current_organization_id();
alter table public.invitations alter column invited_by set default auth.uid();
