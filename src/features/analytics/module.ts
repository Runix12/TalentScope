import type { ModuleDefinition } from "@/types/module";

export const analyticsModule: ModuleDefinition = {
  id: "analytics",
  title: "Analytics",
  href: "/analytics",
  summary: "Sourcing yield, pipeline conversion and data quality over time.",
  plannedPhase: 7,
  plannedPhaseLabel: "Phase 7 — Analytics & production readiness",
  capabilities: [
    "Weekly sourcing yield against the 10–25 profiles target",
    "Match distribution and pipeline conversion per vacancy",
    "Source performance comparison",
    "Data-quality and freshness metrics",
  ],
};
