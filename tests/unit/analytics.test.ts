import { describe, expect, it } from "vitest";

import {
  dataQuality,
  furthestStagePerCandidate,
  pipelineFunnel,
  recentWeeks,
  scoreDistribution,
  sourcePerformance,
  weeklyYield,
  yieldSummary,
} from "@/lib/analytics/metrics";

const NOW = new Date("2026-12-23T10:00:00Z"); // Wednesday, week 52

describe("weekly yield", () => {
  it("lists the last weeks oldest first, Monday-based", () => {
    const weeks = recentWeeks(NOW, 3);
    expect(weeks).toEqual([
      { week: "2026-W50", monday: "2026-12-07" },
      { week: "2026-W51", monday: "2026-12-14" },
      { week: "2026-W52", monday: "2026-12-21" },
    ]);
  });

  it("counts profiles per Brussels week and fills empty weeks with 0", () => {
    const yieldPerWeek = weeklyYield(
      [
        "2026-12-21T08:00:00Z",
        "2026-12-20T23:30:00Z", // Monday 00:30 in Brussels: week 52
        "2026-12-15T12:00:00Z",
        "2025-01-01T12:00:00Z", // outside the window
      ],
      NOW,
      3,
    );
    expect(yieldPerWeek.map((w) => w.count)).toEqual([0, 1, 2]);
  });

  it("summarises complete weeks against the 10–25 target", () => {
    const weeks = [9, 10, 25, 26, 3].map((count, i) => ({ week: `w${i}`, monday: "", count }));
    expect(yieldSummary(weeks)).toEqual({
      average: 17.5,
      weeksWithinTarget: 2,
      weeksBelowTarget: 1,
      weeksAboveTarget: 1,
    });
  });
});

describe("score distribution", () => {
  it("keeps unscored matches out of the low band", () => {
    const { buckets, unscored } = scoreDistribution([0, 19.9, 20, 59, 80, 100, null, null]);
    expect(buckets.map((b) => b.count)).toEqual([2, 1, 1, 0, 2]);
    expect(buckets[4].label).toBe("80–100");
    expect(unscored).toBe(2);
  });
});

describe("pipeline funnel", () => {
  const matches = [
    { id: "m1", candidate_id: "c1", stage: "discovered" as const },
    { id: "m2", candidate_id: "c2", stage: "not_interested" as const },
    { id: "m3", candidate_id: "c2", stage: "interview" as const },
  ];
  const events = [
    { job_match_id: "m2", to_stage: "contacted" as const },
    { job_match_id: "unknown", to_stage: "hired" as const },
  ];

  it("counts the furthest stage a match ever reached, including history", () => {
    const funnel = pipelineFunnel(matches, events);
    const reached = Object.fromEntries(funnel.map((s) => [s.stage, s.reached]));
    expect(reached.discovered).toBe(3);
    expect(reached.shortlisted).toBe(2);
    expect(reached.contacted).toBe(2);
    expect(reached.interview).toBe(1);
    expect(reached.hired).toBe(0);
    expect(funnel[0].share).toBe(1);
  });

  it("reports source performance per candidate", () => {
    const furthest = furthestStagePerCandidate(matches, events);
    const perf = sourcePerformance(
      [
        { provider: "manual_entry", candidate_id: "c1" },
        { provider: "referral_list", candidate_id: "c2" },
        { provider: "referral_list", candidate_id: "c2" },
      ],
      furthest,
    );
    expect(perf).toEqual([
      { provider: "manual_entry", profiles: 1, shortlisted: 0, contacted: 0 },
      { provider: "referral_list", profiles: 1, shortlisted: 1, contacted: 1 },
    ]);
  });
});

describe("data quality", () => {
  it("counts completeness and stale sources", () => {
    const rows = [
      {
        id: "a",
        hasContact: true,
        region: "flanders",
        languages: ["nl"],
        experienceCount: 2,
        skillCount: 1,
        verifiedSkillCount: 1,
      },
      {
        id: "b",
        hasContact: false,
        region: null,
        languages: [],
        experienceCount: 0,
        skillCount: 0,
        verifiedSkillCount: 0,
      },
    ];
    const metrics = dataQuality(rows, new Map([["a", "2025-06-01T00:00:00Z"]]), NOW);
    const byId = Object.fromEntries(metrics.map((m) => [m.id, m.count]));
    expect(byId).toMatchObject({
      experience: 1,
      skills: 1,
      verified: 1,
      region: 1,
      contact: 1,
      stale: 1,
      no_source: 1,
    });
    expect(metrics.every((m) => m.total === 2)).toBe(true);
  });
});
