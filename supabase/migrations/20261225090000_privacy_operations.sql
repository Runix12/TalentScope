-- TalentScope Phase 7: privacy operations.
--
-- * public.record_data_export: writes an audit entry when an admin exports a
--   candidate's data for a data subject access request (GDPR art. 15/20).
--   Members cannot write the audit log directly; this function checks the
--   permission and the organization, and stores identifiers only.
-- * public.undo_import: source-level deletion. Removes the profiles a sourcing
--   run created, unless a recruiter has worked with them since (another source,
--   an activity, a task, or a pipeline step beyond "to review"). Those are kept
--   and counted, so a recruiter can decide per profile.

-- ---------------------------------------------------------------------------
-- Data export audit entry
-- ---------------------------------------------------------------------------
create or replace function public.record_data_export(p_candidate_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  org uuid := private.current_organization_id();
begin
  if auth.uid() is null or org is null or not private.can(org, 'retention:manage') then
    raise exception 'Not allowed to export candidate data' using errcode = '42501';
  end if;
  if not exists (select 1 from public.candidates where id = p_candidate_id and organization_id = org) then
    raise exception 'Candidate not found' using errcode = '23503';
  end if;
  insert into public.audit_logs (organization_id, actor_id, actor_type, action, entity_type, entity_id, metadata)
  values (org, auth.uid(), 'user', 'export', 'candidates', p_candidate_id,
          jsonb_build_object('purpose', 'data_subject_request'));
end;
$$;

revoke all on function public.record_data_export(uuid) from public, anon;
grant execute on function public.record_data_export(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Undo an import (source-level deletion)
-- ---------------------------------------------------------------------------
create or replace function public.undo_import(p_run_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  org uuid := private.current_organization_id();
  removed integer := 0;
  kept integer := 0;
  cand uuid;
begin
  if auth.uid() is null or org is null or not private.can(org, 'retention:manage') then
    raise exception 'Not allowed to undo an import' using errcode = '42501';
  end if;
  if not exists (select 1 from public.sourcing_runs where id = p_run_id and organization_id = org) then
    raise exception 'Sourcing run not found' using errcode = '23503';
  end if;

  for cand in
    select distinct r.candidate_id
    from public.sourcing_results r
    where r.sourcing_run_id = p_run_id and r.organization_id = org
      and r.result_status = 'new' and r.candidate_id is not null
  loop
    if (select count(*) from public.candidate_sources s where s.candidate_id = cand) > 1
       or exists (select 1 from public.activities a where a.candidate_id = cand)
       or exists (select 1 from public.tasks t where t.candidate_id = cand)
       or exists (select 1 from public.job_matches m
                  where m.candidate_id = cand and m.stage not in ('discovered', 'to_review')) then
      kept := kept + 1;
    else
      update public.sourcing_results
        set reason = 'Profile removed when the import was undone.'
        where sourcing_run_id = p_run_id and candidate_id = cand;
      delete from public.candidates where id = cand and organization_id = org;
      removed := removed + 1;
    end if;
  end loop;

  insert into public.audit_logs (organization_id, actor_id, actor_type, action, entity_type, entity_id, metadata)
  values (org, auth.uid(), 'user', 'undo_import', 'sourcing_runs', p_run_id,
          jsonb_build_object('removed', removed, 'kept', kept));
  return jsonb_build_object('removed', removed, 'kept', kept);
end;
$$;

revoke all on function public.undo_import(uuid) from public, anon;
grant execute on function public.undo_import(uuid) to authenticated;
