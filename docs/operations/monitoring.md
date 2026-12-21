# Monitoring

## Health check

`GET /api/health` (public, no data): `200 {"status":"ok","database":"ok"}` when the app and the
database answer, `503` otherwise. Point an uptime monitor at it every 5 minutes and alert the
owner (see contacts in `incident-response.md`) after two failures. **To decide:** which uptime
service.

## What to watch

| Signal | Where | Action |
| --- | --- | --- |
| App or database down | Uptime monitor on `/api/health` | `incident-response.md` |
| Weekly run did not finish or failed | n8n message (says when the run did not finish), Sourcing → Weekly automation run log | Open the run, choose Continue; check errors |
| n8n workflow did not start | n8n executions list; add an n8n **Error Trigger** workflow that e-mails the owner | Fix credential or URL, run by hand |
| AI spend | Anthropic Console usage and spend limit; per-run cap in Settings; 60 AI requests per user per hour | Lower the cap or switch AI off in Settings |
| Server errors | Host logs (errors show a reference on screen; search the logs for it) | Fix, or treat as incident |
| Database health | Supabase dashboard: CPU, disk, connections, slow queries | Scale up or add an index (new migration) |
| Failed sign-ins / unknown users | Supabase Auth logs; "access pending" users in Settings → Team | Remove stale invitations; investigate bursts |

## Routine checks

- **Weekly (recruitment lead):** the weekly summary — overdue privacy notices, profiles past
  retention, import rows to check.
- **Monthly (admin):** audit log (Settings → Audit log): unexpected exports, deletions or role
  changes; members who left ABN are deactivated.
- **Quarterly (admin):** restore test (`backup-and-restore.md`), key rotation dates, dependency
  updates (`npm audit`, framework releases).
