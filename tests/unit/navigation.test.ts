import { describe, expect, it } from "vitest";

import { ALL_NAV, isNavItemActive } from "@/config/navigation";

describe("navigation", () => {
  it("contains the eight Phase 1 modules in order", () => {
    expect(ALL_NAV.map((i) => i.module.title)).toEqual([
      "Dashboard", "Jobs", "Candidates", "Sourcing", "Matching", "Pipeline", "Analytics", "Settings",
    ]);
  });

  it("matches nested routes without matching prefixes of other routes", () => {
    expect(isNavItemActive("/jobs", "/jobs")).toBe(true);
    expect(isNavItemActive("/jobs", "/jobs/123")).toBe(true);
    expect(isNavItemActive("/jobs", "/jobsx")).toBe(false);
  });
});
