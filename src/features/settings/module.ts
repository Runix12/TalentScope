import type { ModuleDefinition } from "@/types/module";

export const settingsModule: ModuleDefinition = {
  id: "settings",
  title: "Settings",
  href: "/settings",
  summary: "Workspace, users, roles, integrations and privacy controls.",
  placeholderTitle: "More administration arrives in later phases",
  plannedPhase: 7,
  plannedPhaseLabel: "Phase 7 — Analytics & production readiness",
  capabilities: [
    "Audit log viewer (entries are already recorded)",
    "Candidate retention period (not decided yet) and data-subject requests",
    "Integration configuration and pause switches",
    "Country, region and language settings",
  ],
};
