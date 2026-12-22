# Backup and restore

PostgreSQL (Supabase) is the only source of truth. The app servers and n8n hold no data that
cannot be rebuilt from git and the environment settings.

## Backups

- **Supabase daily backups** are included on paid plans. **Point-in-time recovery (PITR)** is an
  add-on; recommended for production. **To decide:** plan and PITR window.
- Targets (proposal, **to decide**): recovery point objective 24 hours without PITR (minutes
  with PITR); recovery time objective 4 hours.
- Backups contain personal data. Keep them in the EU and no longer than the retention policy
  allows. Supabase deletes its own backups after the plan's window.
- Optional extra copy (logical dump), for example monthly, stored encrypted in ABN storage:
  ```bash
  pg_dump "$DATABASE_URL" -Fc --no-owner -f talentscope-$(date +%F).dump
  ```
  Use the connection string from Supabase → Database settings; never commit dumps.

## Restore test

Run a restore test **before go-live and every quarter**, and record the date and result below.

**Automated (local and CI):** `npm run db:restore-test` dumps the local database, restores it
into a scratch database, compares the row count of every table and checks that row-level
security is still enabled everywhere, then removes the scratch database. CI runs it on every
pull request.

**Production (manual):**
1. In Supabase, restore the latest backup (or a PITR point) **into a new project**, never over
   production.
2. Check: migrations list matches git (`npx supabase migration list`), row counts of
   `candidates`, `jobs`, `job_matches`, `audit_logs` are plausible, RLS is enabled on every
   public table:
   ```sql
   select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;  -- expect no rows
   ```
3. Point a staging build at the restored project and sign in once.
4. Delete the restored project afterwards (it contains personal data).

| Date | Environment | Backup used | Result | By |
| --- | --- | --- | --- | --- |
| _first test before go-live_ | | | | |

## Recovering data

- **Whole database lost or corrupted:** restore the latest good backup or PITR point into a new
  project, verify as above, switch the app's environment variables to it, rebuild, announce.
- **One record deleted by mistake:** restore a backup into a new project, export the needed rows,
  re-insert them through the app or SQL. Check first whether the deletion was a data subject
  request: then it must stay deleted.
- After any restore, data deleted for privacy reasons since the backup may have come back:
  re-apply those deletions using the audit log (`delete` entries on `candidates`).
