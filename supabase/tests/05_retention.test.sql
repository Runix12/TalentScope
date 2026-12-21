-- Candidate retention: 6 months after the last contact by default, computed per
-- candidate, visible only within the organization, changeable by admins only.
begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql

select plan(13);

select is((select candidate_retention_months from public.organizations where id = :'org_a'), 6::smallint,
  'default retention is 6 months');
select throws_ok(format($$update public.organizations set candidate_retention_months = 0 where id = %L$$, :'org_a'),
  '23514', null, 'retention must be at least 1 month');

-- Make candidate A old: created and sourced 10 months ago, no contact since.
update public.candidates set created_at = now() - interval '10 months' where id = :'cand_a';
update public.candidate_sources set collected_at = now() - interval '10 months' where candidate_id = :'cand_a';
update public.job_matches set stage_changed_at = now() - interval '10 months' where candidate_id = :'cand_a';
select is((select retention_expired from public.candidate_retention where candidate_id = :'cand_a'), true,
  'no contact for 10 months: retention expired');
select is((select retention_expires_at::date from public.candidate_retention where candidate_id = :'cand_a'),
  ((now() - interval '10 months') + interval '6 months')::date, 'expiry is last contact + 6 months');

-- An internal note is not contact.
insert into public.activities (organization_id, candidate_id, activity_type, occurred_at)
  values (:'org_a', :'cand_a', 'note', now() - interval '1 month');
select is((select retention_expired from public.candidate_retention where candidate_id = :'cand_a'), true,
  'an internal note does not extend retention');

-- A call does.
insert into public.activities (organization_id, candidate_id, activity_type, occurred_at)
  values (:'org_a', :'cand_a', 'call', now() - interval '2 months');
select is((select retention_expired from public.candidate_retention where candidate_id = :'cand_a'), false,
  'a call 2 months ago keeps the data');
select is((select last_contact_at::date from public.candidate_retention where candidate_id = :'cand_a'),
  (now() - interval '2 months')::date, 'last contact is the call');

-- A future date cannot extend retention beyond now + period.
insert into public.activities (organization_id, candidate_id, activity_type, occurred_at)
  values (:'org_a', :'cand_a', 'email', now() + interval '5 years');
select is((select last_contact_at <= now() from public.candidate_retention where candidate_id = :'cand_a'), true,
  'future dates are capped at now');

-- Shorter period: 1 month makes the 2-month-old call expired again (after removing the future e-mail).
delete from public.activities where candidate_id = :'cand_a' and activity_type = 'email';
update public.organizations set candidate_retention_months = 1 where id = :'org_a';
select is((select retention_expired from public.candidate_retention where candidate_id = :'cand_a'), true,
  'the organization period applies');

-- Visibility and permissions.
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'admin_b', 'role', 'authenticated')::text, true) as _jwt \gset
select is((select count(*) from public.candidate_retention where organization_id = :'org_a'), 0::bigint,
  'another organization sees no retention rows');
select set_config('request.jwt.claims', json_build_object('sub', :'recruiter_a', 'role', 'authenticated')::text, true) as _jwt \gset
select is((select count(*) from public.candidate_retention), 1::bigint, 'recruiter sees own organization');
update public.organizations set candidate_retention_months = 24 where id = :'org_a';
select set_config('request.jwt.claims', json_build_object('sub', :'admin_a', 'role', 'authenticated')::text, true) as _jwt \gset
select lives_ok(format($$update public.organizations set candidate_retention_months = 12 where id = %L$$, :'org_a'),
  'admin changes the retention period');
reset role;
select is((select candidate_retention_months from public.organizations where id = :'org_a'), 12::smallint,
  'only the admin change was applied (recruiter update had no effect)');

select * from finish();
rollback;
