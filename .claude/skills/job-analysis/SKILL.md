---
name: job-analysis
description: Design and test structured vacancy analysis (Job Intelligence) and sourcing criteria for TalentScope. Use when building prompts, schemas or code that turn a job description into editable sourcing criteria.
---

# Job analysis

Spec: `docs/blueprint.md` §3.2 and §6.1.

- Output is a structured, editable sourcing profile validated with Zod (`src/lib/validation`): standardized title, function group, must/nice requirements, seniority, relevant certifications, NL/FR/EN title variants, industry terms, country = Belgium, region, language and travel requirements.
- Requirements are proposals; a recruiter approves them before sourcing or matching uses them.
- Do not add requirements the description does not support. Mark absent information as unknown.
- Never derive criteria from protected characteristics (age, gender, nationality, health, etc.). Language requirements only when job-relevant.
- Store prompt version, model id and schema version with every analysis.
- Test with fixed fixtures; never call the live API in unit tests.
