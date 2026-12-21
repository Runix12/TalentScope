# Privacy operations and AI governance

> Draft for ABN's privacy contact and legal counsel. It describes what TalentScope supports
> technically; the legal assessment (lawful basis, DPIA, EU AI Act) is **to be completed by ABN**
> before real candidate data is used (blueprint §9, §13.1).

## Processing overview (input for the record of processing activities)

| Item | TalentScope |
| --- | --- |
| Purpose | Recruitment for ABN Cleanroom Technology vacancies in Belgium |
| Data subjects | Applicants and potential candidates (professionals) |
| Data | Name, professional headline, employer, region, languages, work experience, education, skills, optional e-mail / phone / profile URL, recruiter notes and tasks, match assessments |
| Not collected | Date of birth, photo, nationality, gender, health or other special categories; import columns like these are ignored, rows mentioning them are refused |
| Sources | Manual entry, controlled CSV imports with a declared origin (own applicant system, events, referrals, contracted provider, own contacts); stored per profile with collection date |
| Lawful basis | **To decide** per source (often legitimate interest, art. 6(1)(f)); recorded per candidate in the privacy record |
| Retention | Organization setting (currently 6 months after the last contact); profiles past the date are listed for review, never deleted silently |
| Processors | Supabase (database, auth; EU region), Anthropic (Claude API, AI analysis), the hosting provider, n8n (only counts, no candidate data), Microsoft (sign-in) — **check DPAs and transfer terms** |
| Access | ABN staff only, invite-only, roles admin / recruiter / viewer, enforced in the database (RLS) |

## Data subject requests

| Request | How in TalentScope | Who |
| --- | --- | --- |
| Information (art. 14, indirect collection) | Each imported profile gets a privacy record with the notice *not sent*; the weekly summary counts pending and overdue (> 30 days) notices; mark *sent* on the candidate page after sending | Recruiter |
| Access / portability (art. 15, 20) | Candidate page → **Export all data (access request)**: a JSON file with profile, sources, experience, education, skills, privacy records, matches, stage history, AI assessments, activities and tasks. Each export is written to the audit log | Admin |
| Rectification (art. 16) | Edit the candidate; changes are audited (field names only) | Recruiter |
| Erasure (art. 17) | Candidate page → **Delete** (type *delete*); removes the profile and everything linked; the audit log keeps only that a record was deleted | Recruiter / admin |
| Objection (art. 21) | Record the objection on the candidate's privacy record; stop processing; delete unless there is a reason to keep the record of the objection | Recruiter |
| Deletion request from a source | Sourcing run → **Undo this import** (admins): removes the untouched profiles that import created; profiles a recruiter worked with are kept and counted for a decision one by one | Admin |

Answer within one month (art. 12(3)). Verify the requester's identity before exporting.

## Retention

- Settings → Data retention sets the period (1–60 months after the last contact).
- Candidates past the date are flagged on the candidate list and counted in the weekly summary.
  A recruiter deletes them, or records a new contact if the candidate agreed to stay.
- Audit log and run logs contain identifiers and counts only, no candidate values.
  **To decide:** how long to keep audit entries (proposal: 2 years).

## AI governance (EU AI Act)

AI that evaluates candidates for recruitment is likely **high-risk** (Annex III, point 4).
TalentScope's design supports the obligations; the assessment itself is **ABN's to complete**.

| Obligation area | What TalentScope does |
| --- | --- |
| Human oversight | AI never changes a pipeline stage; only recruiters shortlist, contact or reject. Notices on match pages say so |
| Transparency to users | Every score shows evidence per criterion, unknowns, confidence, model, prompt and score version |
| Data governance | Only professional data is sent to the model; names and contact details are not part of the AI input; protected characteristics are refused at import and discarded in AI answers |
| Record-keeping / logging | Every AI output is stored immutably with model, prompt version, schema version and input hash; the audit log records changes and exports |
| Accuracy and robustness | Quotes in AI answers are checked against the profile; unsupported claims are dropped; missing data stays *unknown*, never a mismatch; structured output is validated |
| Cost and misuse limits | Per-run cap for the weekly run, 60 AI requests per user per hour |
| Still to do (ABN) | Risk assessment, DPIA, technical documentation, informing candidates that AI supports the review, deployer obligations and staff training |
