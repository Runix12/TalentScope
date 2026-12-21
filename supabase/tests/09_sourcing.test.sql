-- Sourcing runs: recruiters create queued runs; status, counts and results are
-- written only by the server, cannot be deleted from a browser, and stay
-- inside their organization.
begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql

select plan(13);

-- Signed-in recruiter -----------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'recruiter_a', 'role', 'authenticated')::text, true) as _jwt \gset

insert into public.sourcing_runs (id, job_id, source, status, profiles_found, new_profiles, created_by, started_at)
  values ('f1111111-0000-4000-8000-0000000000aa', :'job_a', 'csv_import', 'completed', 500, 500, :'admin_a', now());
select results_eq(
  $$select status::text, profiles_found, new_profiles, started_at is null from public.sourcing_runs where id = 'f1111111-0000-4000-8000-0000000000aa'$$,
  $$values ('queued', 0, 0, true)$$,
  'a client-created run always starts queued with zero counts');
select is((select created_by from public.sourcing_runs where id = 'f1111111-0000-4000-8000-0000000000aa'), :'recruiter_a'::uuid,
  'the creator is the signed-in recruiter, not a forged value');
select throws_ok($$update public.sourcing_runs set status = 'completed' where id = 'f1111111-0000-4000-8000-0000000000aa'$$,
  '42501', null, 'a recruiter cannot change a run''s status');
select throws_ok(format($$delete from public.sourcing_runs where id = %L$$, :'run_a'),
  '42501', null, 'a recruiter cannot delete a run log');
select throws_ok(format($$insert into public.sourcing_results (organization_id, sourcing_run_id, result_status) values (%L, %L, 'new')$$, :'org_a', :'run_a'),
  '42501', null, 'a recruiter cannot write run results');
select throws_ok(format($$insert into public.sourcing_runs (job_id, source) values (%L, 'csv_import')$$, :'job_b'),
  '23503', null, 'a run cannot point at another organization''s vacancy');
select is((select count(*) from public.sourcing_runs), 2::bigint, 'a recruiter sees only their organization''s runs');

-- Viewer ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', :'viewer_a', 'role', 'authenticated')::text, true) as _jwt \gset
select throws_ok(format($$insert into public.sourcing_runs (job_id, source) values (%L, 'csv_import')$$, :'job_a'),
  '42501', null, 'a viewer cannot start a sourcing run');
select is((select count(*) from public.sourcing_results), 1::bigint, 'a viewer can read the organization''s run results');

-- Other organization ---------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', :'recruiter_b', 'role', 'authenticated')::text, true) as _jwt \gset
select is((select count(*) from public.sourcing_runs where organization_id = :'org_a'), 0::bigint,
  'another organization sees none of these runs');
reset role;

-- Server (service role) --------------------------------------------------------------
set local role service_role;
select set_config('request.jwt.claims', '', true) as _jwt \gset
select lives_ok(format($$update public.sourcing_runs set status = 'completed', started_at = now(), completed_at = now(), profiles_found = 2 where id = %L$$, :'run_a'),
  'the server records the outcome of a run');
select lives_ok(format($$insert into public.sourcing_results (organization_id, sourcing_run_id, candidate_id, result_status, row_number, reason) values (%L, %L, %L, 'needs_review', 2, 'Possible duplicate')$$, :'org_a', :'run_a', :'cand_a'),
  'the server can send a possible duplicate to review');
select throws_ok(format($$insert into public.sourcing_results (organization_id, sourcing_run_id, result_status) values (%L, %L, 'rejected')$$, :'org_a', :'run_a'),
  '23514', null, 'unknown result statuses are rejected');
reset role;

select * from finish();
rollback;
