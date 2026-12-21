-- CRM integrity: attribution is set by the database, links stay within one
-- candidate and organization, and consent bookkeeping rules hold.
begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql

select plan(16);

-- A second candidate in org A without a match, to test cross-candidate links.
insert into public.candidates (id, organization_id, full_name)
values ('d1111111-0000-4000-8000-000000000099', :'org_a', 'Second Person');

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'recruiter_a', 'role', 'authenticated')::text, true) as _jwt \gset

-- Activities ---------------------------------------------------------------------
insert into public.activities (candidate_id, job_match_id, activity_type, notes, user_id)
values (:'cand_a', :'match_a', 'call', 'Intro call', :'admin_a');
select is((select user_id from public.activities where notes = 'Intro call'), :'recruiter_a'::uuid,
  'activity author is the signed-in user, not the value sent by the client');
select throws_ok(format($$insert into public.activities (candidate_id, job_match_id, activity_type) values (%L, %L, 'note')$$,
  'd1111111-0000-4000-8000-000000000099', :'match_a'), '23503', null,
  'an activity cannot point at another candidate''s vacancy link');
select throws_ok(format($$insert into public.activities (candidate_id, activity_type) values (%L, 'gossip')$$, :'cand_a'),
  '23514', null, 'unknown activity types are rejected');
select throws_ok(format($$update public.activities set user_id = %L where notes = 'Intro call'$$, :'admin_a'),
  '42501', null, 'the author cannot be rewritten');

-- Tasks --------------------------------------------------------------------------
insert into public.tasks (candidate_id, description, assigned_user_id, created_by)
values (:'cand_a', 'Send follow-up', :'admin_a', :'admin_a');
select is((select created_by from public.tasks where description = 'Send follow-up'), :'recruiter_a'::uuid,
  'task creator is the signed-in user');
select throws_ok(format($$insert into public.tasks (candidate_id, description, assigned_user_id) values (%L, 'x', %L)$$,
  :'cand_a', :'admin_b'), '23503', null, 'a task cannot be assigned to a member of another organization');
select throws_ok(format($$update public.tasks set assigned_user_id = %L where description = 'Send follow-up'$$, :'admin_b'),
  '23503', null, 'reassigning to another organization is rejected');
select throws_ok(format($$insert into public.tasks (candidate_id, description) values (%L, '   ')$$, :'cand_a'),
  '23514', null, 'an empty task description is rejected');
select lives_ok($$update public.tasks set status = 'done' where description = 'Send follow-up'$$,
  'recruiter can complete a task');

-- Job match review attribution -----------------------------------------------------
update public.job_matches set stage = 'to_review', reviewed_by = :'admin_a', reviewed_at = '2020-01-01' where id = :'match_a';
select ok((select reviewed_by is distinct from :'admin_a'::uuid from public.job_matches where id = :'match_a'),
  'clients cannot set the reviewer themselves');
update public.job_matches set stage = 'shortlisted' where id = :'match_a';
select is((select reviewed_by from public.job_matches where id = :'match_a'), :'recruiter_a'::uuid,
  'moving out of review records the recruiter as reviewer');
select throws_ok(format($$update public.job_matches set owner_id = %L where id = %L$$, :'admin_b', :'match_a'),
  '23503', null, 'a match owner must be in the same organization');

-- Consent ------------------------------------------------------------------------
select throws_ok(format($$insert into public.consent_records (candidate_id, purpose, legal_basis, notice_status) values (%L, 'Recruitment', 'legitimate_interest', 'sent')$$, :'cand_a'),
  '23514', null, 'a sent notice needs a date');
select lives_ok(format($$insert into public.consent_records (candidate_id, purpose, legal_basis, notice_status, notice_sent_at) values (%L, 'Recruitment', 'legitimate_interest', 'sent', now())$$, :'cand_a'),
  'legitimate interest with a dated notice is accepted');
select throws_ok($$update public.consent_records set withdrawal_at = now() where purpose = 'Recruitment'$$,
  '23514', null, 'only consent-based records can be withdrawn');

-- Viewer cannot write CRM data ---------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', :'viewer_a', 'role', 'authenticated')::text, true) as _jwt \gset
select throws_ok(format($$insert into public.activities (candidate_id, activity_type) values (%L, 'note')$$, :'cand_a'),
  '42501', null, 'viewer cannot log activities');

select * from finish();
rollback;
