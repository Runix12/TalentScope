import type { ModuleDefinition } from "@/types/module";

export const sourcingModule: ModuleDefinition = {
  id: "sourcing",
  title: "Sourcing",
  href: "/sourcing",
  summary: "Run and monitor sourcing through authorized data sources only.",
  plannedPhase: 5,
  plannedPhaseLabel: "Phase 5 — Sourcing integrations",
  capabilities: [
    "Configure sourcing runs per vacancy with approved search criteria",
    "Choose from authorized providers and controlled import paths",
    "Run status, counts, logs and error handling per run",
    "Deduplication against the central candidate database",
  ],
  guardrails: [
    "Official APIs, licensed providers and approved integrations only — no LinkedIn scraping.",
    "Provider terms, rate limits and data-use restrictions are respected.",
  ],
};
