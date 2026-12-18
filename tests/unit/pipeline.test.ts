import { describe, expect, it } from "vitest";

import { PIPELINE_STAGES, isTransitionAllowed, jobInputSchema, pipelineStageSchema } from "@/lib/validation";

describe("pipeline rules", () => {
  it("defines every stage exactly once", () => {
    expect(PIPELINE_STAGES.map((s) => s.id)).toEqual(pipelineStageSchema.options);
  });

  it("never lets automation shortlist, contact, hire or reject", () => {
    for (const stage of ["shortlisted", "approved_for_contact", "contacted", "interview", "hired", "not_interested", "archived"] as const) {
      expect(isTransitionAllowed(stage, "system")).toBe(false);
      expect(isTransitionAllowed(stage, "recruiter")).toBe(true);
    }
  });

  it("lets automation place records in discovery and review", () => {
    expect(isTransitionAllowed("discovered", "system")).toBe(true);
    expect(isTransitionAllowed("to_review", "system")).toBe(true);
  });
});

describe("job input schema", () => {
  it("accepts a minimal Belgian vacancy and defaults to draft", () => {
    const job = jobInputSchema.parse({ title: "Validation Engineer", functionGroup: "commissioning_validation", country: "BE" });
    expect(job.status).toBe("draft");
  });

  it("rejects vacancies outside Belgium", () => {
    expect(jobInputSchema.safeParse({ title: "Engineer", functionGroup: "engineering", country: "NL" }).success).toBe(false);
  });
});
