-- TalentScope LOCAL seed data. Runs on `supabase db reset` against the local stack only.
-- Everything here is fictional: no real people, e-mail addresses or employers.
-- Never run against a hosted project.
--
-- Local sign-in (dev login, see README):
--   admin@example.com / recruiter@example.com / viewer@example.com  (organization A)
--   other-admin@example.com                                          (organization B)
--   password: talentscope-local

-- Organizations -------------------------------------------------------------
insert into public.organizations (id, name) values
  ('a0000000-0000-4000-8000-000000000001', 'ABN Cleanroom Technology (local demo)'),
  ('b0000000-0000-4000-8000-000000000002', 'Isolation Test Organization');

-- Invitations: the auth trigger turns them into profiles when the users are created.
insert into public.invitations (organization_id, email, role) values
  ('a0000000-0000-4000-8000-000000000001', 'admin@example.com', 'admin'),
  ('a0000000-0000-4000-8000-000000000001', 'recruiter@example.com', 'recruiter'),
  ('a0000000-0000-4000-8000-000000000001', 'viewer@example.com', 'viewer'),
  ('b0000000-0000-4000-8000-000000000002', 'other-admin@example.com', 'admin');

-- Auth users (local only) ----------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('talentscope-local', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('full_name', u.full_name), now(), now(), '', '', '', ''
from (values
  ('10000000-0000-4000-8000-0000000000a1'::uuid, 'admin@example.com', 'Local Admin'),
  ('10000000-0000-4000-8000-0000000000a2'::uuid, 'recruiter@example.com', 'Local Recruiter'),
  ('10000000-0000-4000-8000-0000000000a3'::uuid, 'viewer@example.com', 'Local Viewer'),
  ('20000000-0000-4000-8000-0000000000b1'::uuid, 'other-admin@example.com', 'Other Org Admin')
) as u (id, email, full_name);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), now(), now(), now()
from auth.users u
where u.email like '%@example.com';

-- Fictional recruitment data for organization A --------------------------------
insert into public.jobs (id, organization_id, title, function_group, region, location, status, owner_id, created_by) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Cleanroom Project Engineer', 'project_management', 'flanders', 'Antwerp area', 'open', '10000000-0000-4000-8000-0000000000a2', '10000000-0000-4000-8000-0000000000a1'),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'CQV / Validation Engineer', 'commissioning_validation', 'flanders', 'Ghent area', 'open', '10000000-0000-4000-8000-0000000000a2', '10000000-0000-4000-8000-0000000000a1'),
  ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'Field Service Technician', 'installation_site', 'wallonia', 'Liège area', 'draft', null, '10000000-0000-4000-8000-0000000000a1');

insert into public.candidates (id, organization_id, full_name, headline, region, country) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Demo profile 01', 'Project engineer, cleanroom construction (fictional)', 'flanders', 'BE'),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'Demo profile 02', 'Validation engineer, pharmaceutical facilities (fictional)', 'flanders', 'BE'),
  ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'Demo profile 03', 'Qualification engineer (fictional)', null, null);

insert into public.candidate_sources (organization_id, candidate_id, provider, source_reference, collected_at) values
  ('a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'manual_entry', 'local-seed-01', now()),
  ('a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002', 'manual_entry', 'local-seed-02', now()),
  ('a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000003', 'manual_entry', 'local-seed-03', now());

insert into public.job_matches (organization_id, job_id, candidate_id, stage) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'to_review'),
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000002', 'discovered'),
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000003', 'discovered');

-- One fictional record in organization B, to make isolation visible locally.
insert into public.jobs (organization_id, title, function_group, status) values
  ('b0000000-0000-4000-8000-000000000002', 'Isolation check vacancy (fictional)', 'engineering', 'open');
