-- AI matching integrity: scores and assessments come only from the server
-- (service role), are scoped to one organization, immutable, removed with
-- their subject, and sourcing terms record who approved them.
begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql

select plan(15);

\set hash '''aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''

-- Server pipeline (service role, no auth.uid()) -------------------------------
set local role service_role;
select set_config('request.jwt.claims', '', true) as _jwt \gset
select lives_ok(format($$update public.job_matches set score = 72.5, score_version = 'match-v1', explanation = 'x' where id = %L$$, :'match_a'),
  'the server pipeline can store a score');
select lives_ok(format($$insert into public.ai_assessments (organization_id, entity_type, entity_id, assessment_type, model, prompt_version, schema_version, output, input_hash, created_by)
  values (%L, 'job_match', %L, 'match_assessment', 'test', 'p1', 's1', '{}', %s, %L)$$, :'org_a', :'match_a', :'hash', :'recruiter_a'),
  'the server pipeline can store an assessment');
select throws_ok(format($$insert into public.ai_assessments (organization_id, entity_type, entity_id, assessment_type, model, prompt_version, schema_version, output)
  values (%L, 'job_match', %L, 'match_assessment', 'test', 'p1', 's1', '{}')$$, :'org_b', :'match_a'),
  '23503', null, 'an assessment cannot point at another organization''s match');
select throws_ok(format($$insert into public.ai_assessments (organization_id, entity_type, entity_id, assessment_type, model, prompt_version, schema_version, output, created_by)
  values (%L, 'job_match', %L, 'match_assessment', 'test', 'p1', 's1', '{}', %L)$$, :'org_a', :'match_a', :'admin_b'),
  '23503', null, 'the requester must be a member of the organization');
select throws_ok(format($$insert into public.ai_assessments (organization_id, entity_type, entity_id, assessment_type, model, prompt_version, schema_version, output)
  values (%L, 'job', %L, 'personality_profile', 'test', 'p1', 's1', '{}')$$, :'org_a', :'job_a'),
  '23514', null, 'only known assessment types are accepted');
select throws_ok($$update public.ai_assessments set output = '{"edited": true}'$$,
  '42501', null, 'assessments cannot be edited afterwards');
reset role;

-- Signed-in recruiter ----------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'recruiter_a', 'role', 'authenticated')::text, true) as _jwt \gset
select throws_ok(format($$update public.job_matches set score = 99 where id = %L$$, :'match_a'),
  '42501', null, 'a recruiter cannot write a score');
update public.job_matches set owner_id = :'recruiter_a' where id = :'match_a';
select is((select score from public.job_matches where id = :'match_a'), 72.5::numeric(5, 2),
  'the stored score survives an ordinary update');
select throws_ok(format($$insert into public.ai_assessments (organization_id, entity_type, entity_id, assessment_type, model, prompt_version, schema_version, output)
  values (%L, 'job_match', %L, 'match_assessment', 'fake', 'p1', 's1', '{}')$$, :'org_a', :'match_a'),
  '42501', null, 'a recruiter cannot insert an AI assessment');
insert into public.job_matches (job_id, candidate_id, score, score_version, explanation)
  values (:'job_a', 'd1111111-0000-4000-8000-000000000001', 100, 'forged', 'forged')
  on conflict do nothing;
select is((select count(*) from public.job_matches where score_version = 'forged'), 0::bigint,
  'a score sent with a new link is dropped');
select is((select count(*) from public.ai_assessments where entity_id = :'match_a'), 1::bigint,
  'members can read their organization''s assessments');

select throws_ok(format($$update public.jobs set sourcing_profile_approved_by = %L where id = %L$$, :'admin_a', :'job_a'),
  '42501', null, 'the approver cannot be set by the client');
update public.jobs set sourcing_keywords = '{cleanroom,GMP}' where id = :'job_a';
select is((select sourcing_profile_approved_by from public.jobs where id = :'job_a'), :'recruiter_a'::uuid,
  'approving sourcing terms records the signed-in recruiter');

select set_config('request.jwt.claims', json_build_object('sub', :'admin_b', 'role', 'authenticated')::text, true) as _jwt \gset
select is((select count(*) from public.ai_assessments where organization_id = :'org_a'), 0::bigint, 'another organization sees none of these assessments');
reset role;

-- Deleting the match removes its assessments ----------------------------------------
delete from public.job_matches where id = :'match_a';
select is((select count(*) from public.ai_assessments where entity_id = :'match_a'), 0::bigint,
  'assessments are deleted with their match');

select * from finish();
rollback;
