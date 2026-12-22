-- Cross-organization isolation: a member of one organization can never read or
-- write another organization's rows, for every table with an organization_id.
begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql

select plan(60);

-- Every public table must have RLS enabled.
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0::bigint, 'every public table has row level security enabled');

create temp table org_tables as
  select table_name::text as tbl from information_schema.columns
  where table_schema = 'public' and column_name = 'organization_id' order by 1;
grant select on org_tables to authenticated;
select is((select count(*) from org_tables), 21::bigint, 'all 21 organization-scoped tables and views are covered');

-- Positive control: admin A sees its own rows in every table (so the zero counts below mean something).
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'admin_a', 'role', 'authenticated')::text, true) as _jwt \gset
select cmp_ok(pg_temp.visible_rows(tbl, :'org_a'), '>', 0::bigint, format('admin of A sees own %s rows', tbl))
from org_tables order by tbl;
reset role;

-- Recruiter B: sees nothing from organization A, in any table.
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'recruiter_b', 'role', 'authenticated')::text, true) as _jwt \gset

select is(pg_temp.visible_rows(tbl, :'org_a'), 0::bigint, format('member of B sees no %s rows of A', tbl))
from org_tables order by tbl;

select is((select count(*) from public.organizations), 1::bigint, 'member sees only their own organization');
select is((select count(*) from public.profiles where organization_id = :'org_a'), 0::bigint, 'member of B sees no profiles of A');

-- Writes into organization A are rejected or affect nothing.
select throws_ok(
  format($$insert into public.jobs (organization_id, title, function_group) values (%L, 'Injected', 'engineering')$$, :'org_a'),
  '42501', null, 'member of B cannot insert a job into A');
select throws_ok(
  format($$insert into public.candidates (organization_id, full_name) values (%L, 'Injected')$$, :'org_a'),
  '42501', null, 'member of B cannot insert a candidate into A');

update public.jobs set title = 'Hijacked' where id = :'job_a';
delete from public.candidates where id = :'cand_a';
update public.job_matches set stage = 'to_review' where id = :'match_a';

-- Moving own rows into another organization is not possible (no update grant on organization_id).
select throws_ok(
  format($$update public.jobs set organization_id = %L where id = %L$$, :'org_a', :'job_b'),
  '42501', null, 'organization_id cannot be changed by members');

-- Default organization_id comes from the session, not from the client.
insert into public.jobs (title, function_group) values ('Defaulted job', 'engineering');

reset role;
select is((select title from public.jobs where id = :'job_a'), 'Job A', 'job of A was not changed by B');
select is((select count(*) from public.candidates where id = :'cand_a'), 1::bigint, 'candidate of A was not deleted by B');
select is((select stage::text from public.job_matches where id = :'match_a'), 'discovered', 'match of A was not changed by B');
select is((select organization_id from public.jobs where title = 'Defaulted job'), :'org_b'::uuid,
  'inserted job defaults to the member''s organization');

-- Composite foreign keys stop rows from pointing across organizations, even for privileged code.
select throws_ok(
  format($$insert into public.job_matches (organization_id, job_id, candidate_id) values (%L, %L, %L)$$, :'org_b', :'job_a', :'cand_b'),
  '23503', null, 'a match in B cannot reference a job of A');
select throws_ok(
  format($$insert into public.candidate_skills (organization_id, candidate_id, skill) values (%L, %L, 'x')$$, :'org_b', :'cand_a'),
  '23503', null, 'a skill in B cannot reference a candidate of A');

-- Anonymous visitors have no table access at all.
set local role anon;
select throws_ok('select count(*) from public.jobs', '42501', null, 'anon cannot read jobs');
select throws_ok('select count(*) from public.profiles', '42501', null, 'anon cannot read profiles');
reset role;

-- A deactivated member loses access.
select set_config('request.jwt.claims', '', true) as _jwt \gset
update public.profiles set is_active = false where id = :'recruiter_b';
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'recruiter_b', 'role', 'authenticated')::text, true) as _jwt \gset
select is((select count(*) from public.jobs), 0::bigint, 'deactivated member sees no jobs');
reset role;

-- A signed-in user without a profile sees nothing.
insert into auth.users (id, aud, role, email) values
  ('99999999-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'uninvited@example.test');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"99999999-0000-4000-8000-000000000001","role":"authenticated"}', true) as _jwt \gset
select is((select count(*) from public.jobs), 0::bigint, 'user without profile sees no jobs');
select is((select count(*) from public.organizations), 0::bigint, 'user without profile sees no organization');
reset role;

select * from finish();
rollback;
