import { describe, expect, it } from "vitest";

import { orIlike } from "@/lib/supabase/filters";
import {
  accentInsensitiveNamePattern,
  duplicateKey,
  experienceInputSchema,
  newCandidateSchema,
  providerLabel,
  skillInputSchema,
} from "@/lib/validation/candidate";

const ID = "11111111-1111-4111-8111-111111111111";

describe("newCandidateSchema", () => {
  it("accepts a minimal manual entry and leaves unknown facts empty", () => {
    const parsed = newCandidateSchema.parse({ fullName: "  Test Person ", origin: "referral" });
    expect(parsed.fullName).toBe("Test Person");
    expect(parsed.email).toBeUndefined();
    expect(parsed.languages).toEqual([]);
  });

  it("requires a name and a known origin", () => {
    expect(newCandidateSchema.safeParse({ fullName: "", origin: "referral" }).success).toBe(false);
    expect(newCandidateSchema.safeParse({ fullName: "X", origin: "linkedin_scrape" }).success).toBe(
      false,
    );
  });

  it("normalizes e-mail and validates phone, link and languages", () => {
    expect(
      newCandidateSchema.parse({ fullName: "X", origin: "event", email: "A.B@Example.COM" }).email,
    ).toBe("a.b@example.com");
    expect(
      newCandidateSchema.safeParse({ fullName: "X", origin: "event", phone: "call me" }).success,
    ).toBe(false);
    expect(
      newCandidateSchema.safeParse({ fullName: "X", origin: "event", phone: "+32 470 12 34 56" })
        .success,
    ).toBe(true);
    expect(
      newCandidateSchema.safeParse({
        fullName: "X",
        origin: "event",
        profileUrl: "http://example.com",
      }).success,
    ).toBe(false);
    expect(
      newCandidateSchema.safeParse({ fullName: "X", origin: "event", languages: ["nl", "xx"] })
        .success,
    ).toBe(false);
  });

  it("only accepts an explicit duplicate confirmation", () => {
    expect(
      newCandidateSchema.safeParse({ fullName: "X", origin: "event", confirmDuplicate: "on" })
        .success,
    ).toBe(false);
    expect(
      newCandidateSchema.parse({ fullName: "X", origin: "event", confirmDuplicate: "yes" })
        .confirmDuplicate,
    ).toBe("yes");
  });
});

describe("profile item schemas", () => {
  it("needs an employer or title and a consistent period", () => {
    expect(experienceInputSchema.safeParse({ candidateId: ID }).success).toBe(false);
    expect(
      experienceInputSchema.safeParse({
        candidateId: ID,
        title: "QA",
        startDate: "2021-01-01",
        endDate: "2020-01-01",
      }).success,
    ).toBe(false);
    expect(
      experienceInputSchema.safeParse({
        candidateId: ID,
        employer: "Acme",
        startDate: "2021-01-01",
      }).success,
    ).toBe(true);
  });

  it("requires a skill name", () => {
    expect(skillInputSchema.safeParse({ candidateId: ID, skill: " " }).success).toBe(false);
  });
});

describe("duplicate detection helpers", () => {
  it("treats accents, case and spacing as the same person key", () => {
    expect(duplicateKey("Test  Pérson", "Fictional NV")).toBe(
      duplicateKey("test person", " fictional nv"),
    );
    expect(duplicateKey("Test Person", "A")).not.toBe(duplicateKey("Test Person", "B"));
  });

  it("builds an accent-tolerant, escaped ILIKE pattern", () => {
    expect(accentInsensitiveNamePattern("Jöhn  Smith")).toBe("J_h_ _m_th");
    expect(accentInsensitiveNamePattern("100%_x")).toBe("100\\%\\_x");
  });

  it("labels known providers and keeps unknown ones readable", () => {
    expect(providerLabel("referral")).toBe("Referral");
    expect(providerLabel("some_provider")).toBe("some provider");
  });
});

describe("orIlike", () => {
  it("quotes values so commas and parentheses cannot inject filters", () => {
    const filter = orIlike(["full_name", "current_company"], "a,b)or(id.eq.1");
    expect(filter.split(",ilike").length).toBe(1);
    expect(filter).toContain('full_name.ilike."%a,b)or(id.eq.1%"');
  });
});
