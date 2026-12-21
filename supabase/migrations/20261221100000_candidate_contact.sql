-- Contact details on the canonical candidate record, entered by recruiters or
-- delivered by an authorized source. Personal data: covered by RLS, the audit
-- log (column names only) and the retention period.

alter table public.candidates
  add column email extensions.citext
    check (email is null or (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  add column phone text
    check (phone is null or phone ~ '^\+?[0-9 ()./-]{6,30}$'),
  add column languages text[] not null default '{}'
    check (languages <@ array['nl', 'fr', 'en', 'de']::text[]),
  add column profile_url text
    check (profile_url is null or (char_length(profile_url) <= 500 and profile_url ~ '^https://'));

comment on column public.candidates.email is 'Contact e-mail. Unique per organization: one canonical record per person.';
comment on column public.candidates.profile_url is 'Public profile link entered by a recruiter or provided by an authorized source. Never scraped.';

-- One canonical record per person: the same e-mail cannot be stored twice in one organization.
create unique index candidates_org_email_key on public.candidates (organization_id, email) where email is not null;
create index candidates_org_name_company_idx on public.candidates (organization_id, lower(full_name), lower(current_company));

-- Column grants: the recruitment migration granted updates column by column.
grant update (email, phone, languages, profile_url) on public.candidates to authenticated;
