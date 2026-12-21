-- Pipeline safeguards: automated (system) actors may only place candidates in
-- discovered / to_review. Every recruiter decision stage requires a signed-in user,
-- and every stage change is recorded with its actor.
begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql

select plan(15);
select set_config('request.jwt.claims', '', true) as _jwt \gset

-- System actor (no auth.uid(), e.g. an n8n workflow using the service role) ------
select lives_ok(format($$update public.job_matches set stage = 'to_review' where id = %L$$, :'match_a'),
  'system may move a match to to_review');

select throws_ok(format($$update public.job_matches set stage = %L where id = %L$$, s, :'match_a'),
  '42501', null, format('system cannot set decision stage %s', s))
from unnest(array['shortlisted', 'approved_for_contact', 'contacted', 'interview', 'hired', 'not_interested', 'archived']) as s;

select throws_ok(format($$insert into public.job_matches (organization_id, job_id, candidate_id, stage) values (%L, %L, %L, 'shortlisted')$$,
  :'org_b', :'job_b', :'cand_b'), '42501', null, 'system cannot insert a match directly as shortlisted');

select is((select actor_type from public.job_match_stage_events where job_match_id = :'match_a' order by id desc limit 1),
  'system', 'system stage change is recorded as system');

-- Score must carry a version ------------------------------------------------------
select throws_ok(format($$update public.job_matches set score = 80 where id = %L$$, :'match_a'),
  '23514', null, 'a score without score_version is rejected');

-- Recruiter decision ------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'recruiter_a', 'role', 'authenticated')::text, true) as _jwt \gset
select lives_ok(format($$update public.job_matches set stage = 'shortlisted' where id = %L$$, :'match_a'),
  'recruiter shortlists a candidate');
select is((select stage_changed_by from public.job_matches where id = :'match_a'), :'recruiter_a'::uuid,
  'stage_changed_by is the recruiter');
select results_eq(
  format($$select from_stage::text, to_stage::text, actor_type, actor_id from public.job_match_stage_events where job_match_id = %L order by id$$, :'match_a'),
  format($$values (null::text, 'discovered'::text, 'system'::text, null::uuid), ('discovered', 'to_review', 'system', null), ('to_review', 'shortlisted', 'user', %L::uuid)$$, :'recruiter_a'),
  'stage history is complete and attributed');
select throws_ok(format($$insert into public.job_match_stage_events (organization_id, job_match_id, to_stage, actor_type) values (%L, %L, 'hired', 'user')$$,
  :'org_a', :'match_a'), '42501', null, 'members cannot forge stage history');
reset role;

select * from finish();
rollback;
