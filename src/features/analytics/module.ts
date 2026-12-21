import type { ModuleDefinition } from "@/types/module";

export const analyticsModule: ModuleDefinition = {
  id: "analytics",
  title: "Analytics",
  href: "/analytics",
  summary: "Sourcing yield, pipeline conversion, source performance and data quality.",
  plannedPhase: 7,
  plannedPhaseLabel: "Available — needs a connected workspace",
  placeholderTitle: "Connect a workspace to use this module",
  capabilities: [
    "Weekly sourcing yield against the 10–25 profiles target",
    "Pipeline conversion: how many matches reached each stage",
    "Match score distribution, with unscored matches shown separately",
    "Source performance and data-quality and freshness metrics",
  ],
  guardrails: [
    "Counts only: no candidate names in reports.",
    "Scores and stages are support signals, not hiring decisions.",
  ],
};
