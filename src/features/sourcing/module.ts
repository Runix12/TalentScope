import type { ModuleDefinition } from "@/types/module";

export const sourcingModule: ModuleDefinition = {
  id: "sourcing",
  title: "Sourcing",
  href: "/sourcing",
  summary: "Bring candidates in through authorized sources only, with a full run log.",
  plannedPhase: 5,
  plannedPhaseLabel: "Available — needs a connected workspace",
  placeholderTitle: "Connect a workspace to use this module",
  capabilities: [
    "Controlled CSV import per vacancy with declared origin and permitted use",
    "Run status, counts and a result per row",
    "Deduplication against the central candidate database; possible duplicates go to review",
    "Provider-neutral source adapters for future licensed data providers",
  ],
  guardrails: [
    "Official APIs, licensed providers and approved integrations only — no LinkedIn scraping.",
    "Provider terms, rate limits and data-use restrictions are respected.",
    "Imported candidates start in Discovered; recruiters make every further decision.",
  ],
};
