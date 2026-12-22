-- Weekly automation: admins control the settings, everyone in the organization
-- can read them and the run log, only the server writes runs, a week is run at
-- most once per organization, and nothing crosses organizations.
begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql

select plan(16);

-- Admin --------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'admin_a', 'role', 'authenticated')::text, true) as _jwt \gset
select lives_ok($$update public.automation_settings set weekly_enabled = true, max_assessments_per_run = 10$$,
  'an admin can change the automation settings');
select results_eq(
  $$select organization_id, weekly_enabled, ai_matching_enabled, max_assessments_per_run, updated_by from public.automation_settings$$,
  format($$values (%L::uuid, true, true, 10, %L::uuid)$$, :'org_a', :'admin_a'),
  'settings belong to the admin''s organization and record who changed them');
select throws_ok($$update public.automation_settings set max_assessments_per_run = 500$$,
  '23514', null, 'the assessment cap is bounded');
select throws_ok(format($$update public.automation_settings set updated_by = %L$$, :'recruiter_a'),
  '42501', null, 'the editor column cannot be forged');
select throws_ok(format($$insert into public.automation_settings (organization_id, weekly_enabled) values (%L, true)$$, :'org_b'),
  '42501', null, 'an admin cannot create settings for another organization');

-- Recruiter -------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', :'recruiter_a', 'role', 'authenticated')::text, true) as _jwt \gset
select is((select weekly_enabled from public.automation_settings), true, 'a recruiter can read the settings');
update public.automation_settings set weekly_enabled = false;
reset role;
select is((select weekly_enabled from public.automation_settings where organization_id = :'org_a'), true,
  'a recruiter cannot pause the weekly run');
set local role authenticated;
select throws_ok(format($$insert into public.automation_runs (organization_id, trigger, run_key) values (%L, 'manual', 'manual:%s')$$, :'org_a', gen_random_uuid()),
  '42501', null, 'a recruiter cannot write the run log directly');
reset role;

-- Server (service role) ----------------------------------------------------------------
set local role service_role;
select set_config('request.jwt.claims', '', true) as _jwt \gset
select lives_ok(format($$insert into public.automation_runs (id, organization_id, trigger, run_key, heartbeat_at) values ('a0000000-0000-4000-8000-0000000000a1', %L, 'schedule', 'weekly:2026-W52', now())$$, :'org_a'),
  'the server starts a weekly run');
select throws_ok(format($$insert into public.automation_runs (organization_id, trigger, run_key) values (%L, 'schedule', 'weekly:2026-W52')$$, :'org_a'),
  '23505', null, 'the same week cannot be run twice for an organization');
select lives_ok(format($$insert into public.automation_runs (organization_id, trigger, run_key) values (%L, 'schedule', 'weekly:2026-W52')$$, :'org_b'),
  'another organization runs the same week independently');
select throws_ok(format($$insert into public.automation_runs (organization_id, trigger, run_key) values (%L, 'schedule', 'week 52')$$, :'org_a'),
  '23514', null, 'run keys have a fixed format');
select throws_ok(format($$insert into public.automation_runs (organization_id, trigger, run_key, requested_by) values (%L, 'manual', 'manual:%s', %L)$$, :'org_a', gen_random_uuid(), :'recruiter_b'),
  '23503', null, 'a run cannot be attributed to a member of another organization');
select lives_ok($$update public.automation_runs set status = 'completed', completed_at = now(), summary = '{"newCandidates": 3}' where id = 'a0000000-0000-4000-8000-0000000000a1'$$,
  'the server completes a run');
select throws_ok($$update public.automation_runs set status = 'running', completed_at = null where id = 'a0000000-0000-4000-8000-0000000000a1'$$,
  '42501', null, 'a finished run cannot be reopened');
reset role;

-- Viewer and other organization ------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'recruiter_b', 'role', 'authenticated')::text, true) as _jwt \gset
select is(
  (select count(*) from public.automation_runs where organization_id = :'org_a')
    + (select count(*) from public.automation_settings where organization_id = :'org_a'),
  0::bigint, 'another organization sees none of these settings or runs');
reset role;

select * from finish();
rollback;
