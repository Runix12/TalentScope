import { z } from "zod";

import { findSensitiveTerms, quoteOccursIn } from "@/lib/ai/evidence";
import {
  MATCH_CRITERIA,
  candidateFieldSchema,
  criterionRatingSchema,
  matchCriterionSchema,
  type CandidateField,
  type CriterionRating,
  type MatchAssessmentOutput,
  type MatchCriterionId,
} from "@/lib/ai/schemas";

/**
 * Score calculation (blueprint §6.3). The model only rates each criterion with
 * quoted evidence; the number is calculated here, deterministically, so the
 * formula is documented, versioned and identical for every candidate.
 *
 *   score = 100 × Σ(weight × value) / Σ(weight of criteria with evidence)
 *   value: strong = 1, partial = 0.6, weak = 0.2
 *
 * Criteria without evidence are left out of both sums: missing data is
 * unknown, never a mismatch. Below 40% evidence coverage no score is given.
 */
export const SCORE_VERSION = "match-score-v1";
export const RATING_VALUE: Record<Exclude<CriterionRating, "no_evidence">, number> = {
  strong: 1,
  partial: 0.6,
  weak: 0.2,
};
export const MIN_COVERAGE_FOR_SCORE = 0.4;

export type Confidence = "low" | "medium" | "high";

export interface VerifiedCriterion {
  id: MatchCriterionId;
  label: string;
  weight: number;
  rating: CriterionRating;
  evidence: { field: CandidateField; quote: string }[];
  gaps: string[];
  unknowns: string[];
  /** The model claimed evidence, but none of its quotes could be found in the profile. */
  downgraded: boolean;
}

export interface VerifiedRequirement {
  requirementId: string;
  status: "met" | "partially_met" | "not_met" | "unknown";
  field: CandidateField | null;
  quote: string | null;
}

export interface VerifiedMatch {
  criteria: VerifiedCriterion[];
  requirements: VerifiedRequirement[];
  explanation: string;
  droppedQuotes: number;
}

export interface MatchScore {
  score: number | null;
  coverage: number;
  confidence: Confidence;
  version: typeof SCORE_VERSION;
}

/**
 * Keeps only evidence that occurs in the candidate's own data, fills missing
 * criteria as "no evidence" and drops requirement ids the job does not have.
 */
export function verifyMatch(
  output: MatchAssessmentOutput,
  facts: Record<CandidateField, string>,
  requirementIds: readonly string[],
): VerifiedMatch {
  let droppedQuotes = 0;
  const criteria = MATCH_CRITERIA.map((def) => {
    const raw = output.criteria.find((c) => c.criterion === def.id);
    const evidence = (raw?.evidence ?? []).filter((e) => {
      const ok = quoteOccursIn(e.quote, facts[e.field] ?? "");
      if (!ok) droppedQuotes += 1;
      return ok;
    });
    const claimed = raw?.rating ?? "no_evidence";
    const downgraded = claimed !== "no_evidence" && evidence.length === 0;
    return {
      id: def.id,
      label: def.label,
      weight: def.weight,
      rating: downgraded ? "no_evidence" : claimed,
      evidence,
      gaps: raw?.gaps ?? [],
      unknowns: raw?.unknowns ?? [],
      downgraded,
    } satisfies VerifiedCriterion;
  });

  const known = new Set(requirementIds);
  const seen = new Set<string>();
  const requirements: VerifiedRequirement[] = [];
  for (const r of output.requirements) {
    if (!known.has(r.requirementId) || seen.has(r.requirementId)) continue;
    seen.add(r.requirementId);
    const verified =
      r.quote !== null && r.field !== null && quoteOccursIn(r.quote, facts[r.field] ?? "");
    if (r.quote !== null && !verified) droppedQuotes += 1;
    requirements.push(
      verified
        ? { requirementId: r.requirementId, status: r.status, field: r.field, quote: r.quote }
        : { requirementId: r.requirementId, status: "unknown", field: null, quote: null },
    );
  }
  for (const id of requirementIds) {
    if (!seen.has(id))
      requirements.push({ requirementId: id, status: "unknown", field: null, quote: null });
  }

  return { criteria, requirements, explanation: output.explanation.trim(), droppedQuotes };
}

export function computeMatchScore(
  match: Pick<VerifiedMatch, "criteria" | "droppedQuotes">,
): MatchScore {
  let assessedWeight = 0;
  let weighted = 0;
  for (const c of match.criteria) {
    if (c.rating === "no_evidence") continue;
    assessedWeight += c.weight;
    weighted += c.weight * RATING_VALUE[c.rating];
  }
  const totalWeight = match.criteria.reduce((sum, c) => sum + c.weight, 0) || 1;
  const coverage = assessedWeight / totalWeight;
  const score =
    coverage >= MIN_COVERAGE_FOR_SCORE && assessedWeight > 0
      ? Math.round((1000 * weighted) / assessedWeight) / 10
      : null;
  const confidence: Confidence =
    coverage >= 0.8 && match.droppedQuotes === 0 ? "high" : coverage >= 0.5 ? "medium" : "low";
  return { score, coverage: Math.round(coverage * 100) / 100, confidence, version: SCORE_VERSION };
}

/** Protected-trait terms in the model's own words (evidence quotes are the candidate's data). */
export function sensitiveTermsIn(match: VerifiedMatch): string[] {
  return findSensitiveTerms([
    match.explanation,
    ...match.criteria.flatMap((c) => [...c.gaps, ...c.unknowns]),
  ]);
}

/**
 * What is stored for one match assessment: the verified output, the computed
 * score and the requirements as they were worded at the time. Validated again
 * when read back.
 */
export const storedMatchAssessmentSchema = z.object({
  criteria: z.array(
    z.object({
      id: matchCriterionSchema,
      label: z.string(),
      weight: z.number(),
      rating: criterionRatingSchema,
      evidence: z.array(z.object({ field: candidateFieldSchema, quote: z.string() })),
      gaps: z.array(z.string()),
      unknowns: z.array(z.string()),
      downgraded: z.boolean(),
    }),
  ),
  requirements: z.array(
    z.object({
      requirementId: z.string(),
      status: z.enum(["met", "partially_met", "not_met", "unknown"]),
      field: candidateFieldSchema.nullable(),
      quote: z.string().nullable(),
    }),
  ),
  explanation: z.string(),
  droppedQuotes: z.number(),
  score: z.object({
    score: z.number().nullable(),
    coverage: z.number(),
    confidence: z.enum(["low", "medium", "high"]),
    version: z.string(),
  }),
  requirementTexts: z.array(
    z.object({ id: z.string(), criterion: z.string(), type: z.enum(["must", "nice"]) }),
  ),
});
export type StoredMatchAssessment = z.infer<typeof storedMatchAssessmentSchema>;
