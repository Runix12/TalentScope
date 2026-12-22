# Security and privacy review (Phase 7)

Reviewed before handing over for production setup. "Tested" means an automated test covers it.

| Area | Status | Evidence |
| --- | --- | --- |
| Authentication | Microsoft (Entra ID) only in production; invite-only; optional e-mail domain allow-list; password sign-in only against a localhost database; optional prototype sign-in by e-mail link (flag + domain allow-list, invite-only, domain re-checked in the callback) | `src/lib/auth`, tested (e2e auth, unit auth rules) |
| Authorization | Role checks on the server and RLS on every table; column-level grants on sensitive columns | pgTAP: isolation for all 21 organization-scoped tables, roles, column protection |
| Cross-organization isolation | Members of another organization see and change nothing | pgTAP 01, e2e per module |
| Server-only writes | AI assessments, scores, run logs and automation runs are written only by the server | pgTAP 08–10 |
| Secrets | Never in client bundles; build fails otherwise; `.env*` not committed | `npm run check:secrets` in CI |
| Machine endpoint | `/api/automation/run` needs a ≥ 32-character Bearer secret, compared in constant time; off without it | Unit + e2e |
| Data export | Admins only; RLS-scoped; audited before data is returned | pgTAP 11, e2e |
| Input validation | Zod on every form, action, import row and AI output | Unit tests |
| AI safety | No stage changes by AI; protected-characteristic answers discarded; quotes verified; hourly per-user limit; per-run cap | Unit + e2e |
| HTTP hardening | CSP (no framing, no plugins, same-origin connections plus Supabase), HSTS, nosniff, referrer policy, permissions policy, COOP, no `X-Powered-By` | e2e header test |
| Error handling | Error pages show a reference only, no stack traces | `src/app/(app)/error.tsx`, `global-error.tsx` |
| Audit logging | Triggers on all recruitment tables; exports and undone imports; values never stored | pgTAP, e2e |
| Dependencies | `npm audit --omit=dev --audit-level=high` in CI (0 known issues at review time) | CI |
| Backups | Restore test automated (local/CI); production restore test is a manual runbook step | `npm run db:restore-test` |

## Known limitations / accepted for now

- CSP allows inline scripts and styles (needed by Next.js without nonces). Revisit with
  nonce-based CSP if the threat model requires it.
- Failed AI calls are not counted in the hourly limit (only stored assessments are). The
  Anthropic Console spend limit is the backstop.
- No automatic deletion after the retention date (deliberate: a recruiter decides).
- No in-app notifications; alerts come from n8n and uptime monitoring.
- Penetration test by an independent party: **recommended before go-live** (to decide).
