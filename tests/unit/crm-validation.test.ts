import { describe, expect, it } from "vitest";

import {
  activityInputSchema,
  brusselsToday,
  consentInputSchema,
  linkMatchSchema,
  occurredAtFor,
  stageChangeSchema,
  taskInputSchema,
} from "@/lib/validation/crm";
import {
  ACTIVE_PIPELINE_STAGES,
  CLOSED_PIPELINE_STAGES,
  PIPELINE_STAGES,
} from "@/lib/validation/pipeline";

const ID = "11111111-1111-4111-8111-111111111111";

describe("brusselsToday", () => {
  it("uses the Brussels calendar date", () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Brussels.
    expect(brusselsToday(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });
});

describe("occurredAtFor", () => {
  const now = new Date("2026-12-21T10:15:00Z");
  it("keeps the exact time for today or no date", () => {
    expect(occurredAtFor(undefined, now)).toBe(now.toISOString());
    expect(occurredAtFor("2026-12-21", now)).toBe(now.toISOString());
  });
  it("uses midday for past dates so the calendar day never shifts", () => {
    expect(occurredAtFor("2026-12-01", now)).toBe("2026-12-01T12:00:00Z");
  });
});

describe("pipeline schemas", () => {
  it("links only into a review or shortlist stage", () => {
    expect(linkMatchSchema.parse({ candidateId: ID, jobId: ID }).stage).toBe("to_review");
    expect(linkMatchSchema.safeParse({ candidateId: ID, jobId: ID, stage: "hired" }).success).toBe(
      false,
    );
    expect(linkMatchSchema.safeParse({ candidateId: ID, jobId: "" }).success).toBe(false);
  });
  it("accepts every known stage for an explicit move", () => {
    for (const s of PIPELINE_STAGES) {
      expect(stageChangeSchema.safeParse({ matchId: ID, stage: s.id }).success).toBe(true);
    }
    expect(stageChangeSchema.safeParse({ matchId: ID, stage: "rejected_by_ai" }).success).toBe(
      false,
    );
  });
  it("splits stages into board columns and closed outcomes", () => {
    expect(ACTIVE_PIPELINE_STAGES.length + CLOSED_PIPELINE_STAGES.length).toBe(
      PIPELINE_STAGES.length,
    );
    expect(CLOSED_PIPELINE_STAGES.map((s) => s.id)).toEqual(["not_interested", "archived"]);
  });
});

describe("activities and tasks", () => {
  it("needs text for a note and rejects future dates", () => {
    expect(activityInputSchema.safeParse({ candidateId: ID, type: "note" }).success).toBe(false);
    expect(activityInputSchema.safeParse({ candidateId: ID, type: "call" }).success).toBe(true);
    expect(
      activityInputSchema.safeParse({ candidateId: ID, type: "call", occurredOn: "2999-01-01" })
        .success,
    ).toBe(false);
  });
  it("requires a task description", () => {
    expect(taskInputSchema.safeParse({ candidateId: ID, description: "  " }).success).toBe(false);
    expect(
      taskInputSchema.safeParse({
        candidateId: ID,
        description: "Call back",
        dueDate: "2027-01-10",
      }).success,
    ).toBe(true);
  });
});

describe("consentInputSchema", () => {
  const base = { candidateId: ID, purpose: "Recruitment", legalBasis: "legitimate_interest" };
  it("defaults to notice not sent", () => {
    expect(consentInputSchema.parse(base).noticeStatus).toBe("not_sent");
  });
  it("requires a past date when the notice was sent", () => {
    expect(consentInputSchema.safeParse({ ...base, noticeStatus: "sent" }).success).toBe(false);
    expect(
      consentInputSchema.safeParse({ ...base, noticeStatus: "sent", noticeSentOn: "2999-01-01" })
        .success,
    ).toBe(false);
    expect(
      consentInputSchema.safeParse({ ...base, noticeStatus: "sent", noticeSentOn: "2026-12-01" })
        .success,
    ).toBe(true);
  });
  it("rejects unknown legal bases", () => {
    expect(consentInputSchema.safeParse({ ...base, legalBasis: "because" }).success).toBe(false);
  });
});
