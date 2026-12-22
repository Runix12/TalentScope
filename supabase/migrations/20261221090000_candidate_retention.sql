-- Candidate retention: when does each candidate's data reach the end of the
-- organization's retention period (organizations.candidate_retention_months)?
--
-- The period runs from the LAST CONTACT, the latest of:
--   * the candidate record being created,
--   * a source (re)collecting the profile (candidate_sources.collected_at),
--   * a contact activity (call, e-mail, message, meeting; internal notes do not count),
--   * a pipeline stage change for the candidate.
-- Dates in the future are capped at now() so a mistyped date cannot extend retention.
--
-- Nothing is deleted automatically: this view feeds a review list. Deletion is a
-- separate, recorded action (see docs/phase-3-plan.md).

create view public.candidate_retention
with (security_invoker = true)
as
select
  c.id as candidate_id,
  c.organization_id,
  o.candidate_retention_months as retention_months,
  t.last_contact_at,
  t.last_contact_at + make_interval(months => o.candidate_retention_months) as retention_expires_at,
  t.last_contact_at + make_interval(months => o.candidate_retention_months) <= now() as retention_expired
from public.candidates c
join public.organizations o on o.id = c.organization_id
cross join lateral (
  select least(now(), greatest(
    c.created_at,
    (select max(s.collected_at) from public.candidate_sources s where s.candidate_id = c.id),
    (select max(a.occurred_at) from public.activities a
      where a.candidate_id = c.id and a.activity_type in ('call', 'email', 'message', 'meeting')),
    (select max(m.stage_changed_at) from public.job_matches m where m.candidate_id = c.id)
  )) as last_contact_at
) t;

comment on view public.candidate_retention is
  'Per candidate: last contact and the date the retention period ends. Security invoker: RLS of the underlying tables applies.';

revoke all on public.candidate_retention from anon;
grant select on public.candidate_retention to authenticated;
