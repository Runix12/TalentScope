import type { ModuleDefinition } from "@/types/module";

export const dashboardModule: ModuleDefinition = {
  id: "dashboard",
  title: "Dashboard",
  href: "/dashboard",
  summary: "Weekly overview of vacancies, candidate flow and sourcing activity.",
  plannedPhase: 3,
  plannedPhaseLabel: "Live data from Phase 3",
  capabilities: [
    "Active vacancies and candidate flow per vacancy",
    "New profiles this week and candidates awaiting review",
    "Recent sourcing runs and discoveries",
    "Vacancies with low candidate flow",
  ],
};
