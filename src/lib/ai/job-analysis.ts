import { z } from "zod";

import { findSensitiveTerms, quoteOccursIn } from "@/lib/ai/evidence";
import { jobAnalysisSchema, type JobAnalysis, type RequirementCategory } from "@/lib/ai/schemas";
import type { Language } from "@/lib/validation/common";

/**
 * Post-processing of a Job Intelligence result. Every proposal must be backed
 * by a quote from the vacancy text; proposals without one are marked
 * unsupported and never pre-selected. Requirements that refer to protected
 * characteristics are removed. Nothing here is applied to the vacancy until a
 * recruiter approves it.
 */

const MAX_ITEMS = 15;
const MAX_TERM = 80;

export interface ProposedRequirement {
  criterion: string;
  type: "must" | "nice";
  category: RequirementCategory;
  evidence: string;
  supported: boolean;
}

export interface VerifiedJobAnalysis {
  standardizedTitle: string;
  functionGroup: JobAnalysis["functionGroup"];
  seniority: JobAnalysis["seniority"];
  seniorityEvidence: string | null;
  requirements: ProposedRequirement[];
  removedSensitive: string[];
  titleVariants: { nl: string[]; fr: string[]; en: string[] };
  industryTerms: string[];
  adjacentSectors: string[];
  languages: { language: Language; evidence: string }[];
  travel: { level: JobAnalysis["travel"]["level"]; evidence: string | null };
  unknowns: string[];
}

function cleanTerms(values: readonly string[], maxLength = MAX_TERM): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const value = raw.replace(/\s+/g, " ").trim();
    const key = value.toLowerCase();
    if (!value || value.length > maxLength || seen.has(key)) continue;
    if (findSensitiveTerms([value]).length) continue;
    seen.add(key);
    out.push(value);
    if (out.length >= MAX_ITEMS) break;
  }
  return out;
}

export function verifyJobAnalysis(output: JobAnalysis, vacancyText: string): VerifiedJobAnalysis {
  const removedSensitive: string[] = [];
  const requirements: ProposedRequirement[] = [];
  const seen = new Set<string>();
  for (const r of output.requirements) {
    const criterion = r.criterion.replace(/\s+/g, " ").trim().slice(0, 500);
    if (criterion.length < 2 || seen.has(criterion.toLowerCase())) continue;
    if (findSensitiveTerms([criterion]).length) {
      removedSensitive.push(criterion);
      continue;
    }
    seen.add(criterion.toLowerCase());
    requirements.push({ ...r, criterion, supported: quoteOccursIn(r.evidence, vacancyText) });
    if (requirements.length >= 25) break;
  }

  const seniorityOk =
    output.seniorityEvidence !== null && quoteOccursIn(output.seniorityEvidence, vacancyText);
  const travelOk =
    output.travel.evidence !== null && quoteOccursIn(output.travel.evidence, vacancyText);
  const languages = output.languages.filter(
    (l, i, all) =>
      quoteOccursIn(l.evidence, vacancyText) &&
      all.findIndex((x) => x.language === l.language) === i,
  );

  return {
    standardizedTitle: output.standardizedTitle.trim().slice(0, 160),
    functionGroup: output.functionGroup,
    seniority: seniorityOk ? output.seniority : "unknown",
    seniorityEvidence: seniorityOk ? output.seniorityEvidence : null,
    requirements,
    removedSensitive,
    titleVariants: {
      nl: cleanTerms(output.titleVariants.nl),
      fr: cleanTerms(output.titleVariants.fr),
      en: cleanTerms(output.titleVariants.en),
    },
    industryTerms: cleanTerms(output.industryTerms),
    adjacentSectors: cleanTerms(output.adjacentSectors),
    languages,
    travel: travelOk ? output.travel : { level: "unknown", evidence: null },
    unknowns: cleanTerms(output.unknowns, 240),
  };
}

/** Shape of a stored (verified) job analysis; validated again when read back. */
export const verifiedJobAnalysisSchema = z.object({
  standardizedTitle: z.string(),
  functionGroup: jobAnalysisSchema.shape.functionGroup,
  seniority: jobAnalysisSchema.shape.seniority,
  seniorityEvidence: z.string().nullable(),
  requirements: z.array(
    jobAnalysisSchema.shape.requirements.element.extend({ supported: z.boolean() }),
  ),
  removedSensitive: z.array(z.string()),
  titleVariants: jobAnalysisSchema.shape.titleVariants,
  industryTerms: z.array(z.string()),
  adjacentSectors: z.array(z.string()),
  languages: jobAnalysisSchema.shape.languages,
  travel: jobAnalysisSchema.shape.travel,
  unknowns: z.array(z.string()),
});

/** Every term a recruiter can approve as a sourcing keyword, deduplicated. */
export function sourcingTermsOf(analysis: VerifiedJobAnalysis): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const term of [
    analysis.standardizedTitle,
    ...analysis.titleVariants.nl,
    ...analysis.titleVariants.fr,
    ...analysis.titleVariants.en,
    ...analysis.industryTerms,
    ...analysis.adjacentSectors,
  ]) {
    const key = term.toLowerCase();
    if (!term || seen.has(key)) continue;
    seen.add(key);
    out.push(term);
  }
  return out;
}
