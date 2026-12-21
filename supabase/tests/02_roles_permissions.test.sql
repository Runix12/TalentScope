-- Role permissions within one organization: viewer is read-only, recruiter works
-- with jobs/candidates but cannot manage users or the workspace, admin manages users
-- but cannot change their own role or status, and the last admin is protected.
begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql

select plan(31);

-- Viewer ----------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'viewer_a', 'role', 'authenticated')::text, true) as _jwt \gset
select is((select count(*) from public.jobs), 1::bigint, 'viewer reads jobs');
select is((select count(*) from public.candidates), 1::bigint, 'viewer reads candidates');
select throws_ok($$insert into public.jobs (title, function_group) values ('Viewer job', 'engineering')$$,
  '42501', null, 'viewer cannot create a job');
select throws_ok($$insert into public.candidates (full_name) values ('Viewer candidate')$$,
  '42501', null, 'viewer cannot create a candidate');
select throws_ok($$insert into public.activities (candidate_id, activity_type) values ('d1111111-0000-4000-8000-000000000001', 'note')$$,
  '42501', null, 'viewer cannot log an activity');
update public.jobs set title = 'Viewer edit' where id = :'job_a';
update public.job_matches set stage = 'to_review' where id = :'match_a';
select is((select count(*) from public.invitations), 0::bigint, 'viewer cannot read invitations');
select is((select count(*) from public.audit_logs), 0::bigint, 'viewer cannot read the audit log');
reset role;
select is((select title from public.jobs where id = :'job_a'), 'Job A', 'viewer update of a job had no effect');
select is((select stage::text from public.job_matches where id = :'match_a'), 'discovered', 'viewer cannot move a pipeline stage');

-- Recruiter -------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'recruiter_a', 'role', 'authenticated')::text, true) as _jwt \gset
select lives_ok($$insert into public.jobs (title, function_group) values ('Recruiter job', 'engineering')$$,
  'recruiter creates a job');
select lives_ok($$update public.candidates set headline = 'Updated' where full_name = 'Candidate A'$$,
  'recruiter updates a candidate');
select lives_ok($$insert into public.activities (candidate_id, activity_type) values ('d1111111-0000-4000-8000-000000000001', 'call')$$,
  'recruiter logs an activity');
select throws_ok($$insert into public.invitations (email, role) values ('new@example.test', 'admin')$$,
  '42501', null, 'recruiter cannot invite users');
update public.profiles set role = 'admin' where id = :'viewer_a';
update public.organizations set name = 'Renamed' where id = :'org_a';
select is((select count(*) from public.audit_logs), 0::bigint, 'recruiter cannot read the audit log');
select throws_ok($$insert into public.ai_assessments (organization_id, entity_type, entity_id, assessment_type, model, prompt_version, schema_version, output)
  values ('11111111-1111-4111-8111-111111111111', 'candidate', 'd1111111-0000-4000-8000-000000000001', 'x', 'm', 'p', 's', '{}')$$,
  '42501', null, 'recruiter cannot write AI assessments directly');
select throws_ok($$insert into public.audit_logs (organization_id, actor_type, action, entity_type) values ('11111111-1111-4111-8111-111111111111', 'user', 'x', 'y')$$,
  '42501', null, 'members cannot write audit log entries');
reset role;
select is((select role::text from public.profiles where id = :'viewer_a'), 'viewer', 'recruiter cannot change roles');
select is((select name from public.organizations where id = :'org_a'), 'Test organization A', 'recruiter cannot rename the organization');

-- Admin -----------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'admin_a', 'role', 'authenticated')::text, true) as _jwt \gset
select lives_ok($$insert into public.invitations (email, role) values ('new-recruiter@example.test', 'recruiter')$$,
  'admin invites a user');
select is((select organization_id from public.invitations where email = 'new-recruiter@example.test'), :'org_a'::uuid,
  'invitation defaults to the admin''s organization');
select is((select invited_by from public.invitations where email = 'new-recruiter@example.test'), :'admin_a'::uuid,
  'invited_by is set from the session');
select throws_ok(format($$insert into public.invitations (organization_id, email, role) values (%L, 'x@example.test', 'admin')$$, :'org_b'),
  '42501', null, 'admin cannot invite into another organization');
select lives_ok(format($$update public.profiles set role = 'recruiter' where id = %L$$, :'viewer_a'), 'admin changes a role');
select throws_ok(format($$update public.profiles set role = 'viewer' where id = %L$$, :'admin_a'),
  '42501', null, 'admin cannot change their own role');
select throws_ok(format($$update public.profiles set is_active = false where id = %L$$, :'admin_a'),
  '42501', null, 'admin cannot deactivate themselves');
select throws_ok(format($$update public.profiles set email = 'other@example.test' where id = %L$$, :'viewer_a'),
  '42501', null, 'profile e-mail cannot be changed by members');
select throws_ok(format($$update public.profiles set organization_id = %L where id = %L$$, :'org_b', :'viewer_a'),
  '42501', null, 'profile organization cannot be changed by members');
select cmp_ok((select count(*) from public.audit_logs), '>', 0::bigint, 'admin reads the audit log');
select lives_ok(format($$update public.profiles set role = 'viewer' where id = %L$$, :'admin_a2'), 'admin demotes another admin');
reset role;
select set_config('request.jwt.claims', '', true) as _jwt \gset

-- Last-admin protection also holds for privileged (server-side) code.
select throws_ok(format($$update public.profiles set role = 'recruiter' where id = %L$$, :'admin_a'),
  '23514', null, 'the last active admin cannot be demoted');
select throws_ok(format($$update public.profiles set is_active = false where id = %L$$, :'admin_a'),
  '23514', null, 'the last active admin cannot be deactivated');

select * from finish();
rollback;
