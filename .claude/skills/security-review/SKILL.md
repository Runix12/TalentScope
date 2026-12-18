---
name: security-review
description: Review TalentScope changes for permissions, secrets, privacy controls, audit logging and security tests. Use before merging changes that touch auth, data access, integrations, AI or personal data.
---

# Security review

- Secrets: no server secret in client code or `NEXT_PUBLIC_*`. Run `npm run build && npm run check:secrets`.
- Authorization: enforced server-side and by Supabase RLS; UI checks are convenience only. Cross-organization isolation has tests.
- Least privilege: roles per `src/lib/permissions`; service/secret keys only in server code that needs them.
- Input and AI output validated with Zod.
- Audit log entries for access-sensitive and record-changing actions.
- Privacy: data minimization, retention, data-subject requests, documented lawful basis and sources (blueprint §9).
- Sourcing: no scraping or access-control bypass; respect provider terms and rate limits.
- Headers: security headers set in `next.config.ts`.
