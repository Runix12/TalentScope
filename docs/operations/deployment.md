# Deployment

## Environments

Keep three separate environments (blueprint §9.3). Never share databases or keys between them.

| Environment | Database | Sign-in | AI | Data |
| --- | --- | --- | --- | --- |
| Development | Local Supabase (`npm run db:start`) | Password sign-in for seeded users | Fixture provider | Fictional seed data only |
| Staging | Own Supabase project, EU region | Own Entra ID app registration | Real key with a low spend limit | Fictional or anonymised data only |
| Production | Own Supabase project, EU region (e.g. Frankfurt) | Entra ID app registration of the ABN tenant | Real key with a spend limit | Real candidate data |

**To decide:** where the Next.js app runs. Any Node.js 22 host works:

- a managed platform with an EU region (e.g. Vercel, Netlify);
- Azure App Service or Azure Container Apps (fits a Microsoft 365 organization);
- an ABN server or VM: `npm ci && npm run build && npm start` behind a reverse proxy with HTTPS.

Requirements for any host: HTTPS only, EU region, server-side environment variables, a request
timeout of at least 60 seconds for `/api/automation/run`.

## First deployment

1. Create the Supabase project (EU region). Note the project URL, publishable key and secret key.
2. Apply the migrations. Either:
   - **GitHub Actions** (no local tools needed): run *Actions → Database migrations* with target
     `staging` or `production`, first in mode `preview`, then `apply`. Setup is described below
     under "Migrations workflow".
   - **From a trusted machine:**
     ```bash
     npx supabase login
     npx supabase link --project-ref <project-ref>
     npx supabase db push --remote
     ```
     Without `--remote` the CLI targets the local development database.

   Never run `supabase/seed.sql` against staging or production.
3. Configure Microsoft sign-in (README, "Setting up Microsoft sign-in").
4. Set the environment variables on the host (see `.env.example`):
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`,
   `AUTH_ALLOWED_EMAIL_DOMAINS`, `ANTHROPIC_API_KEY`, `TALENTSCOPE_AUTOMATION_SECRET`.
   Never set `TALENTSCOPE_DEV_PASSWORD_LOGIN` or `TALENTSCOPE_AI_PROVIDER` outside development.
   For a private prototype before Microsoft sign-in exists, `TALENTSCOPE_EMAIL_LINK_SIGNIN=true`
   (README, "Prototype sign-in by e-mail link"); remove it once Microsoft sign-in works.
5. Build and start. `NEXT_PUBLIC_*` values are fixed at build time: rebuild after changing them.
6. Create the first admin once, in the Supabase SQL editor:
   `select private.bootstrap_organization('ABN Cleanroom Technology', '<admin e-mail>');`
7. Sign in, check **Settings → Integrations**, invite the team.
8. Import and configure the n8n workflow (`workflows/n8n/README.md`), then switch the weekly
   run on in **Settings → Weekly automation**.
9. Add the health check to monitoring (`monitoring.md`) and run a restore test
   (`backup-and-restore.md`).

## Releases

1. Changes go through a pull request; CI must be green (type check, lint, unit tests, build,
   client-bundle secret scan, dependency audit, pgTAP, restore test, both e2e suites).
2. Deploy to staging first; apply the migrations to staging (workflow or `db push --remote`), then smoke-test sign-in,
   a vacancy, a candidate and the analytics page.
3. Then production: migrations first (they are written to be backwards compatible), then the app.
4. Rollback: redeploy the previous build. A migration is never edited after it ran; fix forward
   with a new migration.

## Migrations workflow

`.github/workflows/database-migrations.yml` applies `supabase/migrations` to a hosted project. It
only runs when started by hand and never loads seed data.

Setup in GitHub, *Settings → Environments*, one environment per target (`staging`, `production`):

| Name | Kind | Value |
| --- | --- | --- |
| `SUPABASE_ACCESS_TOKEN` | Secret | Personal access token (supabase.com → Account → Access Tokens) |
| `SUPABASE_DB_PASSWORD` | Secret | The project's database password |
| `SUPABASE_PROJECT_REF` | Variable | The project ref (the code in `https://<ref>.supabase.co`) |
| `SUPABASE_DB_URL` | Secret, optional | The *Session pooler* connection string (Connect → Session pooler), only needed if a run reports that IPv6 is not supported |

Add a required reviewer to `production`. Production runs are refused unless started from `main`.

Use: *Actions → Database migrations → Run workflow*, choose the target and `preview`; read the
pending list; run again with `apply`. The run summary shows the history before and after.

## Secrets

| Secret | Where it lives | Rotation |
| --- | --- | --- |
| `SUPABASE_SECRET_KEY` | Host environment only | Yearly, and at once after a suspected leak (Supabase → API keys) |
| `ANTHROPIC_API_KEY` | Host environment only | Yearly, and at once after a suspected leak; set a spend limit in the Anthropic Console |
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` | GitHub environment secrets (migrations workflow) and a password manager | Yearly, at once when someone with access leaves, and after a suspected leak |
| `TALENTSCOPE_AUTOMATION_SECRET` | Host environment and the n8n credential | Yearly; change both places, then run the workflow by hand |
| Entra ID client secret | Supabase Auth provider settings | Before it expires (Entra shows the date) |

The build fails if a server secret ends up in a client bundle (`npm run check:secrets`).
