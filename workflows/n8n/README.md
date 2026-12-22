# n8n workflows

## `weekly-automation.json` — TalentScope weekly automation (blueprint §8)

Every Monday at 07:00 (Europe/Brussels) the workflow calls
`POST /api/automation/run` on TalentScope. Each call advances the current ISO
week's run of every organization that switched the weekly run on, within a
time budget of about 40 seconds. The workflow repeats the call every 30 seconds
until the response says `"done": true` (at most 30 attempts), then builds a
plain-text summary and sends it.

The run is idempotent: a week is keyed as `weekly:YYYY-Www` per organization,
so repeated or retried calls never process a week twice. A run that stops
half-way continues where it stopped.

The summary contains counts only (new profiles against the 10–25 target, matches
waiting for review, import rows to check, privacy notices to send, profiles past
their retention date, overdue tasks, open vacancies with low candidate flow). It
never contains candidate names or contact details.

### Setup

1. Set `TALENTSCOPE_AUTOMATION_SECRET` on the TalentScope server (at least 32
   random characters, e.g. `openssl rand -base64 48`). `SUPABASE_SECRET_KEY`
   must also be set there.
2. In n8n, import `weekly-automation.json`.
3. Create a **Header Auth** credential named `TalentScope automation secret`:
   header name `Authorization`, value `Bearer <the secret>`. Select it in the
   **Advance weekly run** node. Never paste the secret into a node field.
4. In **Advance weekly run**, replace `talentscope.example.com` with the
   TalentScope address.
5. Configure **Send summary** (SMTP credential, sender, recipients) or replace it
   with a Microsoft Teams node, and enable it.
6. Activate the workflow.
7. In TalentScope, an admin switches the weekly run on under
   **Settings → Weekly automation** (new organizations start paused).

### Endpoint responses

| Status | Meaning |
| --- | --- |
| 200 | `{ runKey, done, runs: [{ organization, status, done, lines, summary }] }` |
| 401 | Missing or wrong secret. |
| 503 | `TALENTSCOPE_AUTOMATION_SECRET` or `SUPABASE_SECRET_KEY` not configured. |
| 500 | Temporary failure; safe to retry. |

The exported JSON holds no credentials or secrets; a unit test
(`tests/unit/automation.test.ts`) checks this.
