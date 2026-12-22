import type {
  CandidateField,
  JobAnalysis,
  MatchAssessmentOutput,
  MatchCriterionId,
} from "@/lib/ai/schemas";

/**
 * Deterministic stand-in for Claude, used ONLY by automated tests against a
 * local database (see getAiProvider). It quotes the input verbatim, so its
 * output passes the same evidence checks as real AI output. Stored results are
 * labelled with the model "fixture-local-test".
 */

const UNKNOWN_MARK = "(unknown";

function between(input: string, tag: string): string {
  const match = input.match(new RegExp(`<${tag}[^>]*>\\n?([\\s\\S]*?)\\n?</${tag}>`));
  return match?.[1]?.trim() ?? "";
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/^[-•*]\s*/, "").trim())
    .filter((s) => s.length >= 8);
}

export function fixtureJobAnalysis(input: string): JobAnalysis {
  const text = between(input, "vacancy_text");
  const title = input.match(/Title entered by the recruiter: (.*)/)?.[1]?.trim() ?? "Vacancy";
  const requirements: JobAnalysis["requirements"] = [];
  for (const s of sentences(text)) {
    const lower = s.toLowerCase();
    const must = /\b(must|required|minimum|you have)\b/.test(lower);
    const nice = /\b(nice|plus|preferably|bonus)\b/.test(lower);
    if (!must && !nice) continue;
    const category = /cleanroom|pharma|gmp|semiconductor/.test(lower)
      ? "industry"
      : /year|experience/.test(lower)
        ? "experience"
        : /degree|bachelor|master|certif/.test(lower)
          ? "education"
          : "skills";
    requirements.push({
      criterion: s.slice(0, 120),
      type: must ? "must" : "nice",
      category,
      evidence: s,
    });
  }
  const dutch = sentences(text).find((s) => /\bdutch\b/i.test(s));
  return {
    standardizedTitle: title,
    functionGroup: "unknown",
    seniority: "unknown",
    seniorityEvidence: null,
    requirements,
    titleVariants: {
      nl: [`${title} (NL test variant)`],
      fr: [`${title} (FR test variant)`],
      en: [title],
    },
    industryTerms: ["ISO 14644", "GMP Annex 1"],
    adjacentSectors: ["Pharmaceutical manufacturing"],
    languages: dutch ? [{ language: "nl", evidence: dutch }] : [],
    travel: { level: "unknown", evidence: null },
    unknowns: ["Travel expectations are not described."],
  };
}

const FIELD_FOR: Record<MatchCriterionId, CandidateField> = {
  experience: "experience",
  skills: "skills",
  industry: "headline",
  seniority: "headline",
  education: "education",
  location: "region",
};

export function fixtureMatchAssessment(input: string): MatchAssessmentOutput {
  const field = (f: CandidateField) => {
    const value = between(input, f);
    return value.startsWith(UNKNOWN_MARK) ? "" : value;
  };
  const firstLine = (f: CandidateField) =>
    field(f)
      .split("\n")[0]
      ?.replace(/^-\s*/, "")
      .replace(/\s*\(.*$/, "")
      .trim() ?? "";

  const criteria = (Object.keys(FIELD_FOR) as MatchCriterionId[]).map((criterion) => {
    const quote = firstLine(FIELD_FOR[criterion]);
    if (!quote) {
      return {
        criterion,
        rating: "no_evidence" as const,
        evidence: [],
        gaps: [],
        unknowns: [`The profile does not show ${criterion}.`],
      };
    }
    return {
      criterion,
      rating: criterion === "skills" ? ("strong" as const) : ("partial" as const),
      evidence: [{ field: FIELD_FOR[criterion], quote }],
      gaps: [],
      unknowns: [],
    };
  });

  const skills = field("skills").toLowerCase();
  const requirements = [...input.matchAll(/^- \[([0-9a-f-]{36})\] \([^)]*\) (.*)$/gm)].map(
    ([, id, criterion]) => {
      const word = criterion
        .toLowerCase()
        .split(/\W+/)
        .find((w) => w.length >= 3 && skills.includes(w));
      const line = word
        ? field("skills")
            .split("\n")
            .find((l) => l.toLowerCase().includes(word))
        : undefined;
      return line
        ? {
            requirementId: id,
            status: "met" as const,
            field: "skills" as const,
            quote: line.replace(/^-\s*/, "").replace(/\s*\(.*$/, ""),
          }
        : { requirementId: id, status: "unknown" as const, field: null, quote: null };
    },
  );

  return {
    criteria,
    requirements,
    explanation:
      "Test assessment generated without AI for automated tests. It quotes the profile as evidence and marks missing information as unknown.",
  };
}
