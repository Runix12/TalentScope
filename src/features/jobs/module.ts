import type { ModuleDefinition } from "@/types/module";

export const jobsModule: ModuleDefinition = {
  id: "jobs",
  title: "Jobs",
  href: "/jobs",
  summary: "Create and manage vacancies with structured, editable requirements.",
  plannedPhase: 3,
  plannedPhaseLabel: "Available — needs a connected workspace",
  placeholderTitle: "Connect a workspace to use this module",
  capabilities: [
    "Create, edit, publish internally, pause and close vacancies",
    "Maintain job descriptions and structured must-have / nice-to-have criteria",
    "Belgian location settings: region (Flanders, Brussels, Wallonia), city and language requirements",
    "Dutch, French and English title variants for sourcing",
  ],
  guardrails: [
    "Requirements are reviewed by a recruiter before they are used for sourcing or matching.",
  ],
};
