-- Candidate contact details: one record per e-mail per organization, format
-- checks, and recruiters (not viewers) can edit them.
begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql

select plan(9);

update public.candidates set email = 'Person@Example.test' where id = :'cand_a';
select throws_ok(
  format($$insert into public.candidates (organization_id, full_name, email) values (%L, 'Twin', 'person@example.TEST')$$, :'org_a'),
  '23505', null, 'the same e-mail (any case) cannot be stored twice in one organization');
select lives_ok(
  format($$insert into public.candidates (organization_id, full_name, email) values (%L, 'Other org', 'person@example.test')$$, :'org_b'),
  'another organization can hold its own record with that e-mail');
select throws_ok(format($$update public.candidates set email = 'not-an-email' where id = %L$$, :'cand_a'),
  '23514', null, 'invalid e-mail is rejected');
select throws_ok(format($$update public.candidates set phone = 'call me maybe' where id = %L$$, :'cand_a'),
  '23514', null, 'invalid phone is rejected');
select throws_ok(format($$update public.candidates set profile_url = 'http://insecure.example' where id = %L$$, :'cand_a'),
  '23514', null, 'profile links must be https');
select throws_ok(format($$update public.candidates set languages = '{nl,xx}' where id = %L$$, :'cand_a'),
  '23514', null, 'unknown language codes are rejected');

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'recruiter_a', 'role', 'authenticated')::text, true) as _jwt \gset
select lives_ok(format($$update public.candidates set phone = '+32 470 12 34 56', languages = '{nl,en}' where id = %L$$, :'cand_a'),
  'recruiter updates contact details');
select set_config('request.jwt.claims', json_build_object('sub', :'viewer_a', 'role', 'authenticated')::text, true) as _jwt \gset
update public.candidates set phone = '+32 000 00 00 00' where id = :'cand_a';
select set_config('request.jwt.claims', json_build_object('sub', :'admin_b', 'role', 'authenticated')::text, true) as _jwt \gset
select is((select count(*) from public.candidates where email = 'person@example.test' and organization_id = :'org_a'), 0::bigint,
  'other organization cannot look up an e-mail of A');
reset role;
select is((select phone from public.candidates where id = :'cand_a'), '+32 470 12 34 56', 'viewer update had no effect');

select * from finish();
rollback;
