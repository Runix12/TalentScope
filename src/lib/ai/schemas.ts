import { z } from "zod";

import { languageSchema } from "@/lib/validation/common";
import { functionGroupSchema } from "@/lib/validation/job";

/**
 * Structured AI outputs (blueprint §6). These schemas are sent to Claude as the
 * required output format and validated again before anything is stored.
 * Bump the schema version whenever a schema changes shape.
 */
export const SCHEMA_VERSIONS = {
  jobAnalysis: "job-analysis-schema-v1",
  matchAssessment: "match-schema-v1",
} as const;

// ---------------------------------------------------------------------------
// Job Intelligence (§6.1)
// ---------------------------------------------------------------------------

export const requirementCategorySchema = z.enum([
  "experience",
  "skills",
  "industry",
  "seniority",
  "education",
  "location",
]);
export type RequirementCategory = z.infer<typeof requirementCategorySchema>;

export const jobAnalysisSchema = z.object({
  standardizedTitle: z.string().describe("Standard English job title for this role."),
  functionGroup: z.union([functionGroupSchema, z.literal("unknown")]),
  seniority: z.enum(["junior", "medior", "senior", "lead", "unknown"]),
  seniorityEvidence: z
    .string()
    .nullable()
    .describe("Exact quote from the vacancy text that supports the seniority, or null."),
  requirements: z
    .array(
      z.object({
        criterion: z
          .string()
          .describe(
            "Short, checkable requirement, e.g. '3+ years of cleanroom installation work'.",
          ),
        type: z.enum(["must", "nice"]),
        category: requirementCategorySchema,
        evidence: z
          .string()
          .describe("Exact quote from the vacancy text this requirement is based on."),
      }),
    )
    .describe("Only requirements the vacancy text states or clearly implies."),
  titleVariants: z.object({
    nl: z.array(z.string()),
    fr: z.array(z.string()),
    en: z.array(z.string()),
  }),
  industryTerms: z.array(z.string()),
  adjacentSectors: z.array(z.string()),
  languages: z.array(
    z.object({
      language: languageSchema,
      evidence: z.string().describe("Exact quote from the vacancy text."),
    }),
  ),
  travel: z.object({
    level: z.enum(["none", "occasional", "frequent", "unknown"]),
    evidence: z.string().nullable(),
  }),
  unknowns: z
    .array(z.string())
    .describe("Information a recruiter should add because the vacancy text does not say it."),
});
export type JobAnalysis = z.infer<typeof jobAnalysisSchema>;

// ---------------------------------------------------------------------------
// Matching (§6.3–6.4)
// ---------------------------------------------------------------------------

export const MATCH_CRITERIA = [
  { id: "experience", label: "Relevant work experience", weight: 25 },
  { id: "skills", label: "Technical / functional skills", weight: 25 },
  { id: "industry", label: "Industry relevance", weight: 20 },
  { id: "seniority", label: "Seniority / scope", weight: 10 },
  { id: "education", label: "Education / certifications", weight: 10 },
  { id: "location", label: "Location / mobility", weight: 10 },
] as const;
export type MatchCriterionId = (typeof MATCH_CRITERIA)[number]["id"];
export const matchCriterionSchema = z.enum([
  "experience",
  "skills",
  "industry",
  "seniority",
  "education",
  "location",
]);

/** Candidate fields the model may quote as evidence (no name or contact details). */
export const candidateFieldSchema = z.enum([
  "headline",
  "currentCompany",
  "location",
  "region",
  "languages",
  "experience",
  "education",
  "skills",
  "summary",
]);
export type CandidateField = z.infer<typeof candidateFieldSchema>;

export const criterionRatingSchema = z.enum(["strong", "partial", "weak", "no_evidence"]);
export type CriterionRating = z.infer<typeof criterionRatingSchema>;

export const matchAssessmentSchema = z.object({
  criteria: z.array(
    z.object({
      criterion: matchCriterionSchema,
      rating: criterionRatingSchema.describe(
        "strong/partial/weak need quoted evidence; use no_evidence when the profile does not say (unknown, not a mismatch).",
      ),
      evidence: z.array(
        z.object({
          field: candidateFieldSchema,
          quote: z.string().describe("Exact text copied from that candidate field."),
        }),
      ),
      gaps: z.array(z.string()).describe("Concrete gaps supported by the profile, not guesses."),
      unknowns: z.array(z.string()).describe("What the profile does not say for this criterion."),
    }),
  ),
  requirements: z.array(
    z.object({
      requirementId: z.string(),
      status: z.enum(["met", "partially_met", "not_met", "unknown"]),
      field: candidateFieldSchema.nullable(),
      quote: z
        .string()
        .nullable()
        .describe("Exact text from the candidate field, or null when unknown."),
    }),
  ),
  explanation: z
    .string()
    .describe(
      "Plain-language summary for the recruiter, 3–6 sentences, no recommendation to reject.",
    ),
});
export type MatchAssessmentOutput = z.infer<typeof matchAssessmentSchema>;
