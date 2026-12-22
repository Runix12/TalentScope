-- Privacy operations: data exports are audited, and undoing an import removes
-- only the untouched profiles it created, for admins of the same organization.
begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql

select plan(12);

-- A run of A that created two profiles: one untouched, one a recruiter worked with (cand_a).
\set cand_x  'd1111111-0000-4000-8000-0000000000c1'
insert into public.sourcing_runs (id, organization_id, job_id, source) values
  ('f1111111-0000-4000-8000-0000000000e1', :'org_a', :'job_a', 'csv_import');
insert into public.candidates (id, organization_id, full_name) values (:'cand_x', :'org_a', 'Imported X');
insert into public.candidate_sources (organization_id, candidate_id, provider, source_reference, collected_at)
  values (:'org_a', :'cand_x', 'referral_list', 'ref-x', now());
insert into public.job_matches (organization_id, job_id, candidate_id) values (:'org_a', :'job_a', :'cand_x');
insert into public.sourcing_results (organization_id, sourcing_run_id, candidate_id, result_status) values
  (:'org_a', 'f1111111-0000-4000-8000-0000000000e1', :'cand_x', 'new'),
  (:'org_a', 'f1111111-0000-4000-8000-0000000000e1', :'cand_a', 'new');

-- Recruiter: no privacy operations -------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'recruiter_a', 'role', 'authenticated')::text, true) as _jwt \gset
select throws_ok(format($$select public.record_data_export(%L)$$, :'cand_a'), '42501', null,
  'a recruiter cannot record a data export');
select throws_ok($$select public.undo_import('f1111111-0000-4000-8000-0000000000e1')$$, '42501', null,
  'a recruiter cannot undo an import');

-- Admin of another organization -----------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', :'admin_b', 'role', 'authenticated')::text, true) as _jwt \gset
select throws_ok(format($$select public.record_data_export(%L)$$, :'cand_a'), '23503', null,
  'an admin cannot export a candidate of another organization');
select throws_ok($$select public.undo_import('f1111111-0000-4000-8000-0000000000e1')$$, '23503', null,
  'an admin cannot undo another organization''s import');

-- Admin of A ----------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', :'admin_a', 'role', 'authenticated')::text, true) as _jwt \gset
select lives_ok(format($$select public.record_data_export(%L)$$, :'cand_a'), 'an admin records a data export');
select is((select count(*) from public.audit_logs where action = 'export' and entity_id = :'cand_a' and actor_id = :'admin_a'),
  1::bigint, 'the export is in the audit log, attributed to the admin');
select is((select metadata from public.audit_logs where action = 'export' and entity_id = :'cand_a'),
  '{"purpose": "data_subject_request"}'::jsonb, 'the audit entry holds no personal data');
select throws_ok($$insert into public.audit_logs (organization_id, actor_type, action, entity_type) values ('11111111-1111-4111-8111-111111111111', 'user', 'export', 'candidates')$$,
  '42501', null, 'members still cannot write the audit log directly');

select is(public.undo_import('f1111111-0000-4000-8000-0000000000e1'), '{"removed": 1, "kept": 1}'::jsonb,
  'undo removes the untouched profile and keeps the one with activity');
reset role;
select is((select count(*) from public.candidates where id = :'cand_x'), 0::bigint, 'the untouched imported profile is gone');
select is((select count(*) from public.candidates where id = :'cand_a'), 1::bigint, 'the profile a recruiter worked with is kept');
select is((select count(*) from public.sourcing_results where sourcing_run_id = 'f1111111-0000-4000-8000-0000000000e1'),
  2::bigint, 'the run log keeps every row as evidence');

select * from finish();
rollback;
