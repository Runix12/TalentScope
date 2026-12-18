---
name: candidate-matching
description: Implement explainable, evidence-based candidate–vacancy matching and AI output validation in TalentScope. Use for scoring, match explanations, or any AI assessment of candidates.
---

# Candidate matching

Spec: `docs/blueprint.md` §6.3–6.5.

- Initial weights: experience 25, skills 25, industry 20, seniority 10, education 10, location/mobility 10 — configurable, versioned, not a predictor of hiring success.
- Each criterion returns evidence (quoted from source data), a confidence, and unknowns. Missing data is unknown, never a confirmed mismatch.
- Output: score + score_version, per-criterion evidence, unknowns, gaps, freshness, plain-language explanation. Validate with Zod before storing.
- Never: automatic rejection, shortlisting or hiring; scoring on protected/sensitive traits; personality inference from photos, names or unrelated data. Automated actors may only set `discovered` / `to_review` (see `isTransitionAllowed`).
- Store model id, prompt version and output in `ai_assessments`.
- Assess EU AI Act high-risk obligations before production use.
