-- Access starts with an invitation: the first admin via private.bootstrap_organization,
-- everyone else via an admin. Sign-in without a valid invitation grants nothing.
begin;
create extension if not exists pgtap with schema extensions;

select plan(19);

-- Bootstrap only works on an empty database (start from one inside this transaction).
truncate public.organizations cascade;
select is((select count(*) from public.profiles), 0::bigint, 'starting from an empty workspace');

-- Callable by the database owner only.
set local role authenticated;
select throws_ok($$select private.bootstrap_organization('Hijack', 'x@example.test')$$,
  '42501', null, 'members cannot call bootstrap');
reset role;
set local role service_role;
select throws_ok($$select private.bootstrap_organization('Hijack', 'x@example.test')$$,
  '42501', null, 'the service role cannot call bootstrap');
reset role;

select lives_ok($$select private.bootstrap_organization('Bootstrap Org', 'First.Admin@Example.test')$$,
  'owner bootstraps the first organization');
select throws_ok($$select private.bootstrap_organization('Second Org', 'other@example.test')$$,
  'P0001', 'An organization already exists; invite users from Settings instead', 'bootstrap refuses a second organization');

-- The first admin signs in (e-mail matching is case-insensitive) and becomes admin.
insert into auth.users (id, aud, role, email, raw_user_meta_data, email_confirmed_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'first.admin@example.test', '{"name":"First Admin"}', now());
select results_eq(
  $$select role::text, full_name, is_active from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001'$$,
  $$values ('admin'::text, 'First Admin'::text, true)$$,
  'first sign-in turns the bootstrap invitation into an admin profile');
select isnt((select accepted_at from public.invitations where email = 'first.admin@example.test'), null,
  'bootstrap invitation is marked accepted');

-- Someone without an invitation gets no profile.
insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('aaaaaaaa-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'late@example.test', now());
select is((select count(*) from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000002'), 0::bigint,
  'uninvited sign-in creates no profile');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}', true) as _jwt \gset
select is(public.claim_invitation(), null::uuid, 'claim_invitation without an invitation returns null');

-- The admin invites them afterwards; claim_invitation picks it up.
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}', true) as _jwt \gset
select lives_ok($$insert into public.invitations (email, role) values ('late@example.test', 'recruiter')$$,
  'admin invites the user');
select throws_ok($$insert into public.invitations (email, role) values ('LATE@example.test', 'viewer')$$,
  '23505', null, 'only one open invitation per e-mail');
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}', true) as _jwt \gset
select isnt(public.claim_invitation(), null::uuid, 'claim_invitation attaches the profile');
select is((select role::text from public.profiles where id = auth.uid()), 'recruiter', 'invited role is applied');
reset role;

-- Revoked and expired invitations are ignored.
select set_config('request.jwt.claims', '', true) as _jwt \gset
insert into public.invitations (organization_id, email, role, revoked_at)
  select id, 'revoked@example.test', 'viewer', now() from public.organizations;
insert into public.invitations (organization_id, email, role, expires_at)
  select id, 'expired@example.test', 'viewer', now() - interval '1 day' from public.organizations;
insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('aaaaaaaa-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'revoked@example.test', now()),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'expired@example.test', now());
select is((select count(*) from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000003'), 0::bigint,
  'revoked invitation grants no access');
select is((select count(*) from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000004'), 0::bigint,
  'expired invitation grants no access');

-- An unverified e-mail address cannot claim an invitation, until it is confirmed.
insert into public.invitations (organization_id, email, role)
  select id, 'unverified@example.test', 'admin' from public.organizations;
insert into auth.users (id, aud, role, email) values
  ('aaaaaaaa-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'unverified@example.test');
select is((select count(*) from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000005'), 0::bigint,
  'unverified e-mail does not receive the invitation');
update auth.users set email_confirmed_at = now() where id = 'aaaaaaaa-0000-4000-8000-000000000005';
select is((select role::text from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000005'), 'admin',
  'confirming the e-mail attaches the invitation');

-- Anonymous callers cannot claim anything.
set local role anon;
select throws_ok('select public.claim_invitation()', '42501', null, 'anon cannot call claim_invitation');
reset role;

-- Audit log never stores values, only changed column names.
select is(
  (select count(*) from public.audit_logs where metadata::text ilike '%example.test%'), 0::bigint,
  'audit log contains no personal values');

select * from finish();
rollback;
