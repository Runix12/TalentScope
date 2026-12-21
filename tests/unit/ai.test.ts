import { describe, expect, it } from "vitest";

import { findSensitiveTerms, quoteOccursIn } from "@/lib/ai/evidence";
import { fixtureJobAnalysis, fixtureMatchAssessment } from "@/lib/ai/fixture";
import {
  buildJobAnalysisInput,
  buildMatchInput,
  candidateFacts,
  inputHash,
  type CandidateForAi,
  type JobForAi,
} from "@/lib/ai/inputs";
import { verifyJobAnalysis } from "@/lib/ai/job-analysis";
import {
  computeMatchScore,
  sensitiveTermsIn,
  verifyMatch,
  MIN_COVERAGE_FOR_SCORE,
} from "@/lib/ai/matching";
import {
  jobAnalysisSchema,
  matchAssessmentSchema,
  MATCH_CRITERIA,
  type MatchAssessmentOutput,
} from "@/lib/ai/schemas";

const REQ = "11111111-1111-4111-8111-111111111111";

const job: JobForAi = {
  title: "CQV Engineer",
  functionGroup: "commissioning_validation",
  department: null,
  region: "flanders",
  location: "Ghent",
  languages: ["nl"],
  description:
    "You have at least 3 years of qualification experience in a GMP environment. Knowledge of ISO 14644 is a plus. Fluent Dutch is required.",
  requirements: [{ id: REQ, criterion: "GMP qualification experience", type: "must" }],
};

const candidate: CandidateForAi = {
  headline: "Validation engineer, pharmaceutical facilities",
  currentCompany: "Fictional Pharma NV",
  location: null,
  region: "flanders",
  languages: ["nl", "en"],
  profileSummary: null,
  experience: [
    {
      title: "Validation engineer",
      employer: "Fictional Pharma NV",
      startDate: "2021-03-01",
      endDate: null,
    },
  ],
  education: [],
  skills: [{ skill: "GMP Annex 1", evidence: "intake call" }],
};

describe("evidence checks", () => {
  it("finds quotes regardless of case, spacing and typographic quotes", () => {
    expect(quoteOccursIn("ISO  14644", "Knowledge of iso 14644 is a plus")).toBe(true);
    expect(quoteOccursIn("“GMP”", 'a "gmp" site')).toBe(true);
    expect(quoteOccursIn("semiconductor fab", "pharma only")).toBe(false);
    expect(quoteOccursIn("a", "a long text")).toBe(false);
  });

  it("flags protected characteristics but not ordinary professional words", () => {
    expect(findSensitiveTerms(["Candidate is young and dynamic"])).toEqual(["young"]);
    expect(findSensitiveTerms(["Mother tongue unknown", "married"])).toEqual(["mother", "married"]);
    expect(findSensitiveTerms(["Manager of HVAC commissioning, average project size"])).toEqual([]);
    expect(findSensitiveTerms(["Health and safety training (VCA)"])).toEqual([]);
  });
});

describe("prompt input", () => {
  it("never contains the candidate's name or contact details", () => {
    const input = buildMatchInput(job, { ...candidate });
    expect(input).not.toMatch(/@|\+32|https?:\/\//);
    expect(input).toContain(`[${REQ}]`);
    expect(input).toContain("(unknown — not in the profile)");
  });

  it("hashes input together with prompt and schema version", () => {
    const a = inputHash({ input: "x", promptVersion: "p1", schemaVersion: "s1" });
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(inputHash({ input: "x", promptVersion: "p2", schemaVersion: "s1" })).not.toBe(a);
    expect(inputHash({ input: "x", promptVersion: "p1", schemaVersion: "s1" })).toBe(a);
  });
});

function output(
  partial: Partial<Record<string, ["strong" | "partial" | "weak" | "no_evidence", string, string]>>,
): MatchAssessmentOutput {
  return {
    criteria: MATCH_CRITERIA.map((c) => {
      const [rating, field, quote] = partial[c.id] ?? ["no_evidence", "", ""];
      return {
        criterion: c.id,
        rating,
        evidence: quote ? [{ field: field as never, quote }] : [],
        gaps: [],
        unknowns: [],
      };
    }),
    requirements: [],
    explanation: "Strong validation background.",
  };
}

describe("verifyMatch and computeMatchScore", () => {
  const facts = candidateFacts(candidate);

  it("downgrades claims whose quotes are not in the profile", () => {
    const v = verifyMatch(
      output({ skills: ["strong", "skills", "Semiconductor lithography"] }),
      facts,
      [],
    );
    const skills = v.criteria.find((c) => c.id === "skills")!;
    expect(skills.rating).toBe("no_evidence");
    expect(skills.downgraded).toBe(true);
    expect(v.droppedQuotes).toBe(1);
  });

  it("leaves unknown criteria out of the score instead of counting them as mismatches", () => {
    const v = verifyMatch(
      output({
        experience: ["strong", "experience", "Validation engineer at Fictional Pharma NV"],
        skills: ["strong", "skills", "GMP Annex 1"],
      }),
      facts,
      [],
    );
    const s = computeMatchScore(v);
    expect(s.coverage).toBe(0.5);
    expect(s.score).toBe(100);
    expect(s.confidence).toBe("medium");
  });

  it("calculates the weighted score and gives none below the coverage threshold", () => {
    const v = verifyMatch(
      output({
        experience: ["strong", "experience", "Validation engineer"],
        skills: ["partial", "skills", "GMP Annex 1"],
        industry: ["partial", "headline", "pharmaceutical facilities"],
        seniority: ["weak", "headline", "Validation engineer"],
        location: ["strong", "region", "Flanders"],
      }),
      facts,
      [],
    );
    // (25*1 + 25*0.6 + 20*0.6 + 10*0.2 + 10*1) / 90 = 64/90
    expect(computeMatchScore(v)).toEqual({
      score: 71.1,
      coverage: 0.9,
      confidence: "high",
      version: "match-score-v1",
    });

    const thin = verifyMatch(output({ location: ["strong", "region", "Flanders"] }), facts, []);
    expect(computeMatchScore(thin).coverage).toBeLessThan(MIN_COVERAGE_FOR_SCORE);
    expect(computeMatchScore(thin).score).toBeNull();
    expect(computeMatchScore(thin).confidence).toBe("low");
  });

  it("keeps only known requirement ids and unverified requirement quotes become unknown", () => {
    const out = output({});
    out.requirements = [
      { requirementId: REQ, status: "met", field: "skills", quote: "Not in profile" },
      {
        requirementId: "22222222-2222-4222-8222-222222222222",
        status: "met",
        field: "skills",
        quote: "GMP Annex 1",
      },
    ];
    const v = verifyMatch(out, facts, [REQ]);
    expect(v.requirements).toEqual([
      { requirementId: REQ, status: "unknown", field: null, quote: null },
    ]);
  });

  it("detects sensitive terms in the model's own wording", () => {
    const out = output({});
    out.explanation = "The candidate seems young for this role.";
    expect(sensitiveTermsIn(verifyMatch(out, facts, []))).toEqual(["young"]);
  });
});

describe("verifyJobAnalysis", () => {
  const base = fixtureJobAnalysis(buildJobAnalysisInput(job));

  it("marks proposals without a matching quote as unsupported and drops protected-trait criteria", () => {
    const v = verifyJobAnalysis(
      {
        ...base,
        requirements: [
          {
            criterion: "3 years qualification experience",
            type: "must",
            category: "experience",
            evidence: "at least 3 years of qualification experience",
          },
          {
            criterion: "Python programming",
            type: "nice",
            category: "skills",
            evidence: "Python is required",
          },
          {
            criterion: "Young and dynamic profile",
            type: "must",
            category: "seniority",
            evidence: "x",
          },
        ],
        seniority: "senior",
        seniorityEvidence: "10 years leading teams",
      },
      job.description!,
    );
    expect(v.requirements.map((r) => r.supported)).toEqual([true, false]);
    expect(v.removedSensitive).toEqual(["Young and dynamic profile"]);
    expect(v.seniority).toBe("unknown");
  });
});

describe("fixture provider (tests only)", () => {
  it("produces schema-valid output whose evidence passes verification", () => {
    const analysis = jobAnalysisSchema.parse(fixtureJobAnalysis(buildJobAnalysisInput(job)));
    const verified = verifyJobAnalysis(analysis, job.description!);
    expect(verified.requirements.length).toBeGreaterThan(0);
    expect(verified.requirements.every((r) => r.supported)).toBe(true);
    expect(verified.languages).toHaveLength(1);

    const match = matchAssessmentSchema.parse(
      fixtureMatchAssessment(buildMatchInput(job, candidate)),
    );
    const v = verifyMatch(match, candidateFacts(candidate), [REQ]);
    expect(v.droppedQuotes).toBe(0);
    expect(v.criteria.find((c) => c.id === "education")!.rating).toBe("no_evidence");
    expect(v.requirements[0]).toMatchObject({ requirementId: REQ, status: "met" });
    expect(sensitiveTermsIn(v)).toEqual([]);
  });
});
