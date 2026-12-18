import { describe, expect, it } from "vitest";

import { DEMO_DASHBOARD_DATA } from "@/features/dashboard/demo-data";
import { computeDashboardMetrics, isInSameIsoWeek, startOfIsoWeek } from "@/features/dashboard/metrics";
import type { DashboardData } from "@/features/dashboard/types";

describe("ISO week helpers", () => {
  it("starts the week on Monday", () => {
    expect(startOfIsoWeek("2026-12-16").toISOString().slice(0, 10)).toBe("2026-12-14");
    expect(startOfIsoWeek("2026-12-20").toISOString().slice(0, 10)).toBe("2026-12-14"); // Sunday
    expect(startOfIsoWeek("2026-12-14").toISOString().slice(0, 10)).toBe("2026-12-14");
  });

  it("includes Monday to Sunday only", () => {
    expect(isInSameIsoWeek("2026-12-14", "2026-12-16")).toBe(true);
    expect(isInSameIsoWeek("2026-12-20", "2026-12-16")).toBe(true);
    expect(isInSameIsoWeek("2026-12-13", "2026-12-16")).toBe(false);
    expect(isInSameIsoWeek("2026-12-21", "2026-12-16")).toBe(false);
  });
});

describe("computeDashboardMetrics", () => {
  const base: DashboardData = {
    isDemo: true,
    referenceDate: "2026-12-16",
    vacancies: [
      { id: "a", title: "A", functionGroup: "engineering", region: "flanders", location: "x", status: "open", openedOn: "2026-12-01" },
      { id: "b", title: "B", functionGroup: "engineering", region: "flanders", location: "x", status: "closed", openedOn: "2026-12-01" },
    ],
    candidates: [
      { id: "1", label: "Demo profile 1", headline: "h", functionGroup: "engineering", region: "flanders", vacancyId: "a", stage: "discovered", sourceLabel: "s", discoveredOn: "2026-12-15" },
      { id: "2", label: "Demo profile 2", headline: "h", functionGroup: "engineering", region: "flanders", vacancyId: "a", stage: "hired", sourceLabel: "s", discoveredOn: "2026-12-01" },
    ],
    sourcingRuns: [],
  };

  it("counts open vacancies, new and awaiting-review candidates", () => {
    const m = computeDashboardMetrics(base);
    expect(m.activeVacancies).toBe(1);
    expect(m.totalCandidateProfiles).toBe(2);
    expect(m.newCandidatesThisWeek).toBe(1);
    expect(m.candidatesAwaitingReview).toBe(1);
  });

  it("excludes closed vacancies from the overview and flags low flow", () => {
    const m = computeDashboardMetrics(base);
    expect(m.vacancyOverview.map((r) => r.vacancy.id)).toEqual(["a"]);
    expect(m.vacancyOverview[0]).toMatchObject({ activeCandidates: 1, lowFlow: true });
  });

  it("sorts recent discoveries newest first and respects the limit", () => {
    const m = computeDashboardMetrics(DEMO_DASHBOARD_DATA, 3);
    expect(m.recentDiscoveries).toHaveLength(3);
    const dates = m.recentDiscoveries.map((c) => c.discoveredOn);
    expect([...dates].sort().reverse()).toEqual(dates);
  });
});

describe("demo data safety", () => {
  it("is flagged as demo data", () => {
    expect(DEMO_DASHBOARD_DATA.isDemo).toBe(true);
  });

  it("uses only anonymous, clearly fictional candidate placeholders", () => {
    for (const candidate of DEMO_DASHBOARD_DATA.candidates) {
      expect(candidate.label).toMatch(/^Demo profile \d{2}$/);
      expect(candidate.headline).toContain("(fictional)");
      expect(candidate.sourceLabel).toMatch(/demo/i);
    }
  });

  it("links every candidate and run to a known vacancy", () => {
    const ids = new Set(DEMO_DASHBOARD_DATA.vacancies.map((v) => v.id));
    for (const c of DEMO_DASHBOARD_DATA.candidates) expect(ids.has(c.vacancyId)).toBe(true);
    for (const r of DEMO_DASHBOARD_DATA.sourcingRuns) expect(ids.has(r.vacancyId)).toBe(true);
  });
});
