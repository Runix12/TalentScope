# TalentScope blueprint (plain-text extract of the .docx)
TALENTSCOPE
AI-powered Recruitment Intelligence
PRODUCT SPECIFICATION & TECHNICAL IMPLEMENTATION BLUEPRINT
Target market: BelgiumIndustry: Cleanroom technology & high-tech manufacturing
Version 1.0  |  17 December 2026
Document overview
This document consolidates the TalentScope concept into a practical product and engineering blueprint. It defines the MVP, application modules, data model, AI approach, sourcing strategy for Belgium, privacy and governance requirements, Claude Code project instructions, implementation phases and the first build prompt.
Important scope decisionTalentScope is a recruitment intelligence platform and integrated recruitment CRM, not simply a web scraper. It should discover relevant professionals through authorized data sources, organize candidate information, explain potential job matches and keep recruiters in control of all recruitment decisions.
Contents
1. Product vision and configuration
2. Users, use cases and functional modules
3. Belgian sourcing strategy and data access
4. Technical architecture and technology stack
5. Database architecture
6. AI intelligence and candidate matching
7. Recruitment CRM workflow
8. Automation and weekly sourcing process
9. Privacy, security and AI governance
10. Claude Code project structure and instructions
11. Development roadmap and acceptance criteria
12. First Claude Code build prompt
13. Open decisions and immediate next steps
1. Product vision and configuration
TalentScope is a centralized recruitment intelligence platform for organizations recruiting within the cleanroom technology and high-tech manufacturing ecosystem in Belgium. It supports multiple vacancies across all relevant business functions and maintains one shared candidate database.
Configuration
Decision
Industry
Cleanroom technology / high-tech manufacturing
Functional scope
All functions across the industry: technical, commercial, operational, quality, management and support
Geography
Belgium (country-level target market; regions and language areas configurable)
Candidate sourcing
Primarily LinkedIn and comparable professional platforms, using permitted access and integrations
ATS / CRM
No existing system; build an integrated recruitment CRM
Target sourcing volume
10–25 new candidate profiles per week (quality target, not a guaranteed yield)
Product type
Complete web-based recruitment platform with sourcing, matching, CRM and reporting
1.1 Product principles
One central candidate record can be linked to multiple vacancies.
Every candidate record must retain source provenance and the date it was discovered or updated.
AI provides structured analysis and decision support; recruiters make recruitment decisions.
Missing information must be marked unknown, not guessed or treated automatically as a negative.
Sourcing must use official APIs, licensed data providers, approved integrations or permitted manual workflows.
The system should be modular so data providers can be replaced without rebuilding the application.
2. Users, use cases and functional modules
2.1 User roles
Role
Permissions (initial proposal)
Admin
Manage workspace, users, roles, integrations, retention settings and all recruitment data.
Recruiter
Manage assigned jobs, review candidates, create activities, update pipeline stages and run permitted sourcing.
Viewer
Read-only access to authorized jobs, candidate profiles and reports.
Access should be configurable by organization and, if required, by job or team. Enforce permissions on the server and in database policies.
2.2 Application modules
Module
Core capabilities
Dashboard
Active vacancies, new profiles this week, candidates awaiting review, sourcing activity, pipeline summary and vacancies with low candidate flow.
Job Management
Create, edit, publish internally, pause and close vacancies; maintain job descriptions and structured requirements.
Talent Database
Search, filter, view and manage centralized candidate profiles; maintain experience, skills, education, locations and sources.
Talent Sourcing
Configure sourcing runs, choose authorized sources, review search criteria, import permitted results and track run status.
AI Matching
Compare candidates with vacancies; show explainable scores, evidence, unknowns and potential gaps.
Recruitment CRM
Manage stages, ownership, notes, tasks, reminders, interactions and outcomes.
Analytics
Weekly sourcing yield, match distribution, pipeline conversion, source performance and data-quality metrics.
Administration
Users, roles, country and language settings, integrations, audit logs, privacy and retention controls.
2.3 Industry function taxonomy
Function group
Example roles and related titles
Engineering
Cleanroom Engineer, HVAC Engineer, Mechanical Engineer, Electrical Engineer, Process Engineer, Validation Engineer
Project management
Project Manager, Project Engineer, Construction Project Manager, Technical Project Manager
Installation & site
Installation Technician, Site Supervisor, Cleanroom Installer, Field Service Engineer
Commissioning & validation
Commissioning Engineer, CQV Engineer, Qualification Engineer, Validation Specialist
Sales & business development
Sales Engineer, Business Development Manager, Key Account Manager, Account Executive
Operations & production
Operations Manager, Production Manager, Manufacturing Engineer, Facility Manager
Quality & compliance
QA Engineer, QC Specialist, Quality Manager, EHS Specialist, Compliance Specialist
Management & support
Procurement, Supply Chain, HR, Finance, Marketing, General Management
The taxonomy is a starting point. Job-specific synonyms, local-language titles (Dutch, French and English), industry terms and seniority variants should be editable rather than hard-coded.
3. Belgian sourcing strategy and data access
Belgium is the initial target country. Search configuration should support national sourcing as well as regional filters (for example Flanders, Brussels and Wallonia), city/commuting radius, and language requirements where relevant to a specific vacancy.
3.1 Sourcing channel strategy
Channel
Use in TalentScope
Implementation approach
LinkedIn
Primary professional discovery environment
Use LinkedIn Recruiter and permitted LinkedIn integrations or approved partner access. Where no authorized API access exists, support recruiter-led search and controlled manual profile entry/import.
Professional data providers
Structured profile and company data
Evaluate providers such as People Data Labs or Apollo only after confirming Belgian coverage, lawful sourcing, permitted recruitment use, data provenance, freshness and contract terms.
Company websites
Public team, leadership and career information
Use permitted public pages and respect website terms, robots instructions and applicable law; retain source URL and retrieval date.
Industry associations and events
Identify relevant employers and professionals
Use public directories and event/speaker pages where reuse is permitted.
Other professional communities
Technical and specialist talent discovery
Use official APIs or explicitly permitted data access; avoid bypassing access controls.
LinkedIn limitationDo not build an unauthorized LinkedIn scraper, automate logged-in browsing in breach of platform terms, circumvent rate limits or bypass access controls. LinkedIn profile access and Recruiter integrations are subject to product eligibility, approval and contractual terms. Confirm the organization's actual LinkedIn licenses and API/partner permissions before designing a production integration.
3.2 Source adapter design
Create a provider-neutral source adapter interface. Each integration should return normalized candidate data plus source metadata. The core application should not depend on one provider's proprietary response format.
Provider adapter: authenticate, execute permitted query, handle pagination and rate limits.
Normalizer: map provider fields to TalentScope's canonical candidate schema.
Provenance: record provider, source URL or reference, collection timestamp and permitted-use metadata.
Deduplication: compare exact identifiers where permitted and use cautious fuzzy matching for names, employers and career history.
Review queue: send uncertain or incomplete profiles to a recruiter for verification before CRM activation.
3.3 Belgian search configuration
Field
Examples / behavior
target_country
Belgium; required for a sourcing run.
regions
Flanders, Brussels-Capital Region, Wallonia; configurable per job.
languages
Dutch, French, English; only use where job-relevant.
locations
City, province or permitted radius from job location.
job_title_variants
English, Dutch and French title synonyms.
industry_keywords
Cleanroom, controlled environment, HVAC, GMP, semiconductor, pharmaceutical manufacturing, high-tech facilities.
mobility
On-site, hybrid, travel or relocation requirements; do not infer willingness without evidence.
4. Technical architecture and technology stack
Layer
Recommended technology
Responsibility
Web application
Next.js App Router + TypeScript
Recruiter interface, routing, server-side application logic.
UI system
Tailwind CSS + shadcn/ui
Consistent, accessible, responsive interface.
Database and backend services
Supabase PostgreSQL
Relational data, authentication, storage and database APIs.
Authentication
Supabase Auth
User sign-in and identity.
AI analysis
Anthropic Claude API
Job parsing, profile normalization support, match explanations and summaries.
Workflow automation
n8n
Scheduled sourcing, provider orchestration, notifications and reporting.
Validation
Zod
Validate API inputs and structured AI outputs.
Hosting
Vercel or equivalent
Deploy web application; choose region and data-processing terms carefully.
Version control
GitHub or equivalent
Source control, pull requests, CI and release history.
Testing
Vitest + Playwright (suggested)
Unit, integration and end-to-end testing.
4.1 High-level system flow
Recruiter creates or updates a vacancy in the web application.
Job Intelligence converts the description into editable structured sourcing criteria.
A recruiter approves the criteria and starts a sourcing run, or an approved schedule triggers it.
n8n calls the configured source adapters and receives permitted candidate records.
The backend normalizes, validates and deduplicates incoming data.
Claude produces structured analysis and vacancy-specific match explanations.
Candidates and matches are saved in Supabase with provenance and run history.
Recruiters review candidates, update CRM stages and decide whether to contact them.
4.2 Architecture rules
PostgreSQL is the source of truth; do not use spreadsheets as the primary database.
Keep AI prompts, schemas and model configuration versioned.
Keep privileged operations and API secrets server-side.
Use background jobs for long-running sourcing and AI tasks; do not rely on a browser session staying open.
Make sourcing runs idempotent where possible so retries do not create duplicate candidates.
Log failures, provider limits, token usage and processing status.
5. Database architecture
Use a relational PostgreSQL model. Separate a person's canonical candidate record from their source records, work history, job matches and recruitment activities. This supports one candidate matching several vacancies.
5.1 Core tables
Table
Purpose and key fields
organizations
Workspace / tenant: id, name, created_at.
profiles
User profile: id (auth user id), organization_id, full_name, role.
jobs
Vacancies: id, organization_id, title, department, description, country, region, location, status, owner_id.
job_requirements
Structured criteria: job_id, criterion, requirement_type (must/nice), weight, evidence_notes.
candidates
Canonical person record: id, organization_id, full_name, headline, current_company, location, country, profile_summary, created_at, updated_at.
candidate_experience
Work history: candidate_id, employer, title, start_date, end_date, description, source_id.
candidate_education
Education: candidate_id, institution, qualification, field, dates, source_id.
candidate_skills
Skills and evidence: candidate_id, skill, evidence, confidence/verification state.
candidate_sources
Provenance: candidate_id, provider, source_url/reference, collected_at, last_checked_at, permitted_use metadata.
job_matches
Candidate/job relationship: job_id, candidate_id, score, score_version, explanation, review_status, created_at.
ai_assessments
Structured AI output: entity reference, model, prompt_version, schema_version, output JSON, created_at.
sourcing_runs
Run configuration and status: job_id, started_at, completed_at, status, source, query configuration, counts.
sourcing_results
Run output: sourcing_run_id, candidate_id, result_status, reason, created_at.
activities
CRM history: candidate_id, user_id, activity_type, notes, occurred_at.
tasks
Follow-up tasks: candidate_id, assigned_user_id, due_date, status, description.
consent_records
Where applicable, purpose, legal basis, source of information, notice status, objection/withdrawal and timestamps.
audit_logs
Security and change history: user_id, action, entity_type, entity_id, timestamp, metadata.
5.2 Relationships
One organization has many users, jobs and candidate records.
One job has many job requirements and many job matches.
One candidate has many experience, education, skills and source records.
Candidates and jobs have a many-to-many relationship through job_matches.
A sourcing run can produce many sourcing results; a candidate can appear in more than one run.
Activities and tasks attach to a candidate and optionally to a specific job match.
5.3 Database implementation requirements
Use UUID primary keys, foreign keys, created_at and updated_at timestamps.
Add indexes for organization_id, job status, candidate location, candidate name/search fields, match score and sourcing run status.
Use unique constraints or deduplication rules to avoid duplicate source references within an organization.
Use migrations for all schema changes; never make undocumented production schema edits.
Implement RLS on every exposed table and test cross-organization isolation.
Define data retention and deletion behavior before importing real candidate data.
6. AI intelligence and candidate matching
6.1 Job Intelligence
Input: vacancy description and recruiter-provided details. Output: structured, editable sourcing profile.
Standardized job title and function group.
Required and preferred skills.
Experience and seniority expectations.
Education and certifications where genuinely job-relevant.
Alternative job titles and Dutch/French/English synonyms.
Industry terms and adjacent sectors.
Country, region, language and travel requirements.
6.2 Candidate Intelligence
Normalize available professional information into a consistent profile. Distinguish source-verified facts, AI summaries and unknown information. Never invent missing work history, qualifications, location or language ability.
6.3 Initial matching model
Criterion
Initial weight
Evaluation guidance
Relevant work experience
25%
Role responsibilities, relevant projects and demonstrated scope.
Technical / functional skills
25%
Evidence of required skills, tools, standards and domain expertise.
Industry relevance
20%
Cleanroom, controlled environments, pharma, semiconductor or adjacent high-tech experience.
Seniority / scope
10%
Level of responsibility compared with vacancy requirements.
Education / certifications
10%
Only qualifications explicitly relevant to the job.
Location / mobility
10%
Evidence-based fit with the job's location and travel requirements.
Weights are a configurable starting point, not a validated predictor of hiring success. Job-specific criteria must be reviewed by a recruiter. Avoid treating missing data as a confirmed mismatch.
6.4 Match output
Numeric score with a documented calculation and version.
Evidence supporting each criterion.
Missing or uncertain information.
Potential gaps or mismatches.
Data freshness and confidence indicator.
Plain-language explanation for recruiter review.
6.5 AI safety boundaries
No automatic rejection, ranking-to-reject or hiring decisions.
No scoring based on protected or sensitive personal characteristics.
No personality inference from photos, names, social media or unrelated personal data.
Human review before a candidate is shortlisted or contacted.
Keep prompt versions, model identifiers and assessment outputs for auditability.
Assess whether the intended use triggers EU AI Act high-risk obligations before production deployment.
7. Recruitment CRM workflow
Stage
Meaning / expected action
Discovered
Profile found through an authorized source; not yet reviewed.
To Review
Recruiter needs to verify profile quality and relevance.
Shortlisted
Recruiter considers the candidate potentially suitable for this vacancy.
Approved for Contact
Recruiter has reviewed the profile and approved the next contact step.
Contacted
An outreach attempt has been recorded.
Responded
Candidate has replied.
Interview
Candidate is in an interview process.
Hired
Successful outcome recorded.
Not Interested
Candidate declined or is not interested.
Archived
No active process; retention rules still apply.
Pipeline status should normally be specific to the candidate–vacancy relationship, not a single global status on the candidate. A person may be in an interview process for one role and merely discovered for another.
7.1 CRM features
Assign candidate/job matches to recruiters.
Add internal notes and structured activity records.
Create follow-up tasks and due dates.
Record contact attempts and outcomes.
Filter by stage, vacancy, owner, region and source.
Keep an audit trail of status changes and important edits.
8. Automation and weekly sourcing process
n8n orchestrates scheduled workflows. The initial target is 10–25 net-new, relevant candidate profiles per week. This is a planning target; actual results depend on vacancy requirements, Belgian talent availability, data-source coverage, licensing and search constraints.
8.1 Weekly workflow
Scheduled trigger starts the weekly run (for example, Monday morning, Europe/Brussels time).
Load active vacancies and approved sourcing criteria.
Check that the vacancy's target_country is Belgium and that the source is enabled.
Run queries against authorized source adapters.
Normalize and validate provider responses.
Check source provenance and data-use permissions.
Deduplicate against the central candidate database.
Generate candidate summaries and vacancy-specific match assessments.
Save new candidates, source records, matches and run statistics.
Place uncertain or incomplete records in recruiter review.
Publish a dashboard update and weekly summary.
8.2 Operational controls
Manual 'Run sourcing now' action for authorized users.
Per-provider rate limits, retries and error handling.
Maximum records and spend per run.
Pause switch for each integration.
Run logs showing query, provider, timestamp, counts, errors and cost where available.
No repeated candidate import if a run is retried.
9. Privacy, security and AI governance
Because TalentScope processes professional information about identifiable people and may use AI in recruitment, privacy and governance must be designed into the product from the start. Public availability of a profile does not automatically mean unrestricted reuse is lawful.
9.1 GDPR workstream
Identify and document the lawful basis for each processing purpose; do not assume consent is always the correct basis.
Document the source of candidate information and provide required transparency information, including where data was obtained indirectly.
Apply data minimization: collect only information relevant to the recruitment purpose.
Define retention periods and deletion/anonymization workflows.
Support data subject requests, objections and applicable rights.
Assess whether a Data Protection Impact Assessment (DPIA) is required and complete it where necessary.
Review processor agreements, international transfers, hosting region and provider terms.
Restrict access by role and keep auditable records.
9.2 EU AI Act workstream
AI systems intended for recruitment, selection, filtering or evaluation of candidates can fall within the high-risk categories under the EU AI Act, depending on their intended purpose and implementation. Obtain specialist legal/compliance assessment before operational use. Plan for appropriate risk management, data governance, technical documentation, logging, transparency, human oversight, accuracy and cybersecurity obligations as applicable.
9.3 Security baseline
Supabase Auth and least-privilege roles.
Row Level Security on exposed tables, with automated authorization tests.
Server-side secrets only; never expose service-role keys or Claude API keys in the browser.
Input validation and output validation for all API and AI payloads.
Audit logging for access-sensitive and record-changing actions.
Backups, restore testing, monitoring and incident response procedures.
Separate development, staging and production environments.
10. Claude Code project structure and instructions
10.1 Recommended repository structure
talentscope/├── CLAUDE.md├── README.md├── .env.example├── .claude/│   ├── skills/│   │   ├── architecture/SKILL.md│   │   ├── database-management/SKILL.md│   │   ├── job-analysis/SKILL.md│   │   ├── candidate-matching/SKILL.md│   │   ├── data-quality/SKILL.md│   │   └── security-review/SKILL.md│   └── agents/│       ├── frontend-developer.md│       ├── backend-architect.md│       └── qa-reviewer.md├── src/│   ├── app/│   │   ├── dashboard/│   │   ├── jobs/│   │   ├── candidates/│   │   ├── sourcing/│   │   ├── matching/│   │   ├── pipeline/│   │   ├── analytics/│   │   └── settings/│   ├── components/│   ├── features/│   │   ├── jobs/│   │   ├── candidates/│   │   ├── sourcing/│   │   ├── matching/│   │   └── crm/│   ├── lib/│   │   ├── supabase/│   │   ├── claude/│   │   ├── validation/│   │   └── permissions/│   └── types/├── supabase/│   ├── migrations/│   ├── seed.sql│   └── tests/├── workflows/n8n/└── tests/    ├── unit/    ├── integration/    └── e2e/
10.2 Claude Code Skills
Skill
Purpose
architecture
Apply project architecture, modularity and technical conventions.
database-management
Create and review schema changes, migrations, indexes, constraints and RLS policies.
job-analysis
Design and test structured vacancy analysis and sourcing criteria.
candidate-matching
Implement explainable, evidence-based matching and output validation.
data-quality
Implement normalization, provenance, deduplication and freshness checks.
security-review
Review permissions, secrets, privacy controls, audit logs and security tests.
Skills are reusable instructions for Claude Code. Production AI tasks must be implemented in the application backend and called through the Claude API; a Claude Code Skill does not itself run a scheduled sourcing process.
10.3 Root CLAUDE.md instructions
# CLAUDE.md — TalentScope## ProjectTalentScope is an AI-powered recruitment intelligence platform for cleanroom technology and high-tech manufacturing in Belgium. It is a complete recruitment CRM with sourcing, candidate management, explainable matching and reporting.## Stack- Next.js App Router and TypeScript- Tailwind CSS and shadcn/ui- Supabase PostgreSQL and Supabase Auth- Anthropic Claude API for structured AI analysis- n8n for scheduled workflow orchestration- Zod for validation- Git for version controlUse stable, compatible package versions. Verify current official documentation before relying on specific APIs.## Architecture- Keep frontend, business logic, integrations and AI services modular.- PostgreSQL is the source of truth.- Use server-side functions for privileged operations.- Keep provider-specific code behind source adapters.- Use background jobs for long-running tasks.- Make workflows retry-safe and idempotent where possible.## Data model- Maintain one canonical candidate record per person within an organization.- Model candidate-to-job matches as a separate many-to-many relationship.- Store source provenance and collection timestamps.- Store AI assessments separately with model and prompt versions.- Use migrations for every schema change.## AI rules- Validate structured AI outputs against schemas.- Never invent candidate facts.- Mark missing information as unknown.- Show evidence and uncertainty for every match.- Do not use protected or sensitive traits for candidate scoring.- Never autonomously reject, shortlist or hire candidates.- Require recruiter review for consequential recruitment actions.## Sourcing rules- Use official APIs, approved integrations and licensed data providers.- Do not build unauthorized LinkedIn scraping or access-control bypasses.- Respect provider terms, rate limits and data-use restrictions.- Preserve provenance and support source-level deletion/update requests.## Security and privacy- Never expose secret keys in frontend code.- Enforce authorization on the server and through Supabase RLS.- Test cross-organization data isolation.- Apply least privilege, audit logging and data retention controls.- Design for GDPR and assess EU AI Act obligations before production use.## Development workflow1. Inspect the existing code before changing it.2. Explain the implementation plan for significant changes.3. Implement in small, testable increments.4. Add or update tests.5. Run type checks, linting and relevant tests.6. Report what was tested and what remains incomplete.7. Never claim a feature works without verifying it.## MVP order1. Foundation and application shell.2. Authentication and database.3. Job and candidate management.4. CRM pipeline.5. AI analysis and matching.6. Authorized sourcing integrations.7. n8n weekly automation.8. Analytics, hardening and production readiness.
11. Development roadmap and acceptance criteria
Phase
Scope
Exit criteria
1. Foundation
Next.js app, TypeScript, UI system, navigation, environment config, Supabase client setup.
App runs locally; routes and layout work; typecheck/lint pass; no secrets exposed.
2. Auth & database
Supabase Auth, organization model, roles, migrations, RLS and seed data.
Users can sign in; access boundaries tested; core schema migrates cleanly.
3. Recruitment CRM
Job management, candidate database, profile pages, activities, tasks and pipeline.
Recruiters can create/edit jobs and candidates, link candidates to jobs and manage stages.
4. AI intelligence
Job analysis, candidate normalization, matching and evidence-based explanations.
AI outputs validated; missing data represented as unknown; results reviewable.
5. Sourcing integrations
At least one authorized provider or controlled import path; source adapters; deduplication.
A permitted source can add profiles with provenance; duplicates and failures handled.
6. Weekly automation
n8n schedules, manual run, run monitoring, notifications and reports.
A test run completes end-to-end and is retry-safe.
7. Production readiness
Privacy controls, retention, audit logs, security testing, backups and monitoring.
Security and privacy review completed; operational runbooks and restore test exist.
11.1 MVP acceptance checklist
☐ Application starts locally and deploys to a test environment.
☐ Users can authenticate and only access permitted organization data.
☐ Recruiters can create, edit, pause and close vacancies.
☐ Recruiters can add and manage candidate profiles.
☐ One candidate can be linked to multiple jobs.
☐ Recruiters can review evidence-based match explanations.
☐ Recruitment stages, notes, tasks and activities are recorded.
☐ Source provenance is visible for every imported profile.
☐ Duplicate detection prevents repeated candidate creation.
☐ Sourcing runs have status, logs, counts and error handling.
☐ No unauthorized scraping or unapproved data provider is used.
12. First Claude Code build prompt
Use the following prompt in Claude Code after creating the project folder and adding the CLAUDE.md file. The first task is deliberately limited to the foundation; do not ask Claude to build every module at once.
# TALENTSCOPE — PHASE 1: PROJECT FOUNDATIONYou are the lead software architect and senior full-stack developer responsible for building TalentScope.Read the project's CLAUDE.md before starting.## ObjectiveBuild the technical foundation of a professional AI-powered recruitment intelligence platform for the cleanroom technology and high-tech manufacturing industry in Belgium.The platform will eventually support job management, candidate sourcing, AI matching, candidate relationship management and automated weekly recruitment workflows.For this first phase, focus exclusively on the project foundation and initial application interface.## Step 1 — Inspect and plan1. Inspect the existing project directory.2. Identify whether a Next.js project already exists.3. Check installed dependencies and configuration.4. Propose the required project structure.5. Identify missing configuration and risks.6. Present the implementation plan before making major changes.Do not overwrite existing work without checking it first.## Step 2 — Initialize the applicationSet up:- Next.js App Router- TypeScript- Tailwind CSS- shadcn/ui- Supabase client configuration- ESLint- Environment variable validationUse stable, compatible versions and verify current official documentation. Create an .env.example file without real credentials.## Step 3 — Build the application shellCreate a professional B2B SaaS interface named TalentScope.Sidebar:- Dashboard- Jobs- Candidates- Sourcing- Matching- Pipeline- Analytics- SettingsTop navigation:- Global search placeholder- Notifications placeholder- User profile- Workspace nameDashboard:- Active vacancies- Total candidate profiles- New candidates this week- Candidates awaiting review- Recent sourcing activity- Recent candidate discoveries- Active vacancy overviewUse clearly labeled demo data only where necessary. Never present invented people as real candidates.## Step 4 — Design requirements- Modern, minimal and professional B2B SaaS design.- Clear information hierarchy and consistent spacing.- Responsive desktop and mobile layouts.- Accessible components and sensible empty states.- Avoid generic AI landing-page aesthetics.- Prioritize recruiter usability over decoration.## Step 5 — ArchitectureCreate modular folders for:- Jobs- Candidates- Sourcing- Matching- CRM- Analytics- Shared components- Supabase- AI servicesKeep business logic separate from presentation components.## Step 6 — Explicit exclusionsDo not build LinkedIn scraping.Do not bypass authentication, platform restrictions or provider rate limits.Do not create fake AI functionality.Do not claim integrations work when credentials or approval are absent.Do not implement the complete recruitment system in this phase.Prepare clean interfaces for future integrations.## Step 7 — Verification- Run the development build.- Run TypeScript checks.- Run linting.- Fix errors.- Verify navigation and responsive layouts.- Confirm that no secret keys are exposed.- Document completed and unfinished functionality.## Deliverables1. Working application foundation.2. Project directory structure.3. Dashboard interface.4. Supabase connection configuration.5. Environment variable template.6. Installation and startup instructions.7. List of unfinished functionality.8. Recommended Phase 2 plan.Work incrementally. Do not stop after producing a plan: after presenting the plan and identifying any blockers, implement Phase 1 and verify it.
13. Open decisions and immediate next steps
13.1 Decisions to confirm before production
Decision
Why it matters
Recommended next action
Exact Belgian operating area
National coverage vs priority regions affects search terms and filters.
Start with Belgium-wide search; make Flanders, Brussels and Wallonia selectable.
Recruitment language policy
Dutch, French and English may be relevant depending on role and region.
Support multilingual job titles and candidate records; make language requirements job-specific.
LinkedIn access
Direct integration depends on licenses, approval and contractual access.
Confirm LinkedIn Recruiter subscription and available integration permissions.
Data provider
Coverage, accuracy, lawful basis, freshness and cost vary.
Run a vendor assessment and test Belgian coverage before contracting.
Organization and user model
A single company or multi-tenant SaaS affects security and database design.
Build organization-scoped architecture even if initially used by one company.
Retention and legal basis
Candidate data cannot be retained indefinitely without justification.
Obtain Belgian/EU privacy advice and define retention rules before live sourcing.
13.2 Immediate implementation sequence
Create a Git repository named talentscope.
Create the project folder and add the CLAUDE.md content from this blueprint.
Open the folder in Claude Code.
Run the Phase 1 build prompt.
Review the generated project plan and approve the foundation implementation.
Create a Supabase project in an appropriate region and configure test credentials.
Complete Phase 1 acceptance checks before moving to authentication and database migrations.
In parallel, confirm LinkedIn access and evaluate compliant Belgian professional-data providers.
Recommended MVP boundaryThe first usable release should include authentication, job management, candidate records, candidate-to-job matching, a recruiter pipeline and a controlled candidate import route. Add automated sourcing only after the core CRM works and at least one source has been approved for the intended recruitment use.
Appendix: Key product and compliance references
Use current official documentation and obtain legal review before production. Product features, API availability, pricing and regulatory guidance can change.
Anthropic Claude Code documentation: https://docs.anthropic.com/en/docs/claude-code/overview
Anthropic Claude Code memory / project instructions: https://docs.anthropic.com/en/docs/claude-code/memory
Supabase documentation: https://supabase.com/docs
Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
n8n documentation: https://docs.n8n.io/
LinkedIn Developer documentation: https://learn.microsoft.com/en-us/linkedin/
LinkedIn User Agreement: https://www.linkedin.com/legal/user-agreement
GDPR text — EUR-Lex: https://eur-lex.europa.eu/eli/reg/2016/679/oj
EU AI Act — EUR-Lex: https://eur-lex.europa.eu/eli/reg/2024/1689/oj
Belgian Data Protection Authority: https://www.gegevensbeschermingsautoriteit.be/
END OF PROJECT BLUEPRINT
