import type { ModuleDefinition } from "@/types/module";

export const settingsModule: ModuleDefinition = {
  id: "settings",
  title: "Settings",
  href: "/settings",
  summary: "Workspace, users, roles, integrations and privacy controls.",
  placeholderTitle: "Workspace administration is not available yet",
  plannedPhase: 2,
  plannedPhaseLabel: "Phase 2 — Auth & database",
  capabilities: [
    "Users and roles (Admin, Recruiter, Viewer)",
    "Country, region and language settings",
    "Integration configuration and pause switches",
    "Audit logs, retention periods and data-subject requests",
  ],
};
