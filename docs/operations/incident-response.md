# Incident response

**To decide — contacts:** application owner, technical contact, ABN privacy contact / DPO, IT
security, hosting and Supabase account owners. Keep this table filled in.

| Role | Name | Phone / e-mail |
| --- | --- | --- |
| Application owner | | |
| Technical contact | | |
| Privacy contact / DPO | | |
| IT security | | |

## 1. Outage (app or database unavailable)

1. Check `/api/health`, the host status page and the Supabase status page.
2. If a deployment caused it: redeploy the previous build.
3. If the database is down: follow Supabase support; restore only if data is lost
   (`backup-and-restore.md`).
4. Pause the weekly run in Settings until stable. Record what happened.

## 2. Security incident (suspected leak of a key, account or data)

1. **Contain:** rotate the affected secret at once (`deployment.md` → Secrets); deactivate the
   affected TalentScope user (Settings → Team) and revoke sessions in Supabase Auth; if an
   Entra account is compromised, IT security blocks it in Entra ID.
2. **Preserve evidence:** export the relevant audit log entries (Settings → Audit log), host logs
   and Supabase Auth logs before they roll over.
3. **Assess:** which records, which people, which period. The audit log shows who exported or
   changed what; the data export endpoint writes an entry for every export.
4. Continue with step 3 if personal data may be affected.

## 3. Personal-data breach (GDPR art. 33–34)

1. Inform the privacy contact / DPO **immediately**.
2. The DPO decides on notification to the Belgian Data Protection Authority
   (Gegevensbeschermingsautoriteit / Autorité de protection des données) **within 72 hours** of
   becoming aware, unless the breach is unlikely to result in a risk to people.
3. If the risk to candidates is high, inform them without undue delay (art. 34).
4. Record every breach, including ones not notified: facts, effects, measures taken.

## 4. AI behaviour (wrong, biased or inappropriate output)

1. Switch AI assessments off in Settings → Weekly automation if it affects the weekly run; ask
   recruiters to stop using the AI buttons.
2. Keep the assessment: it is stored with model, prompt version and input hash
   (`ai_assessments`), visible on the match page.
3. Answers that mention protected characteristics are already discarded automatically and nothing
   is stored; a recruiter seeing that message should report it.
4. Fix the prompt or schema in a new version (`src/lib/ai/prompts.ts`), test with fixtures, and
   record the change for the AI Act technical documentation.
