import type { ModuleDefinition } from "@/types/module";

export const candidatesModule: ModuleDefinition = {
  id: "candidates",
  title: "Candidates",
  href: "/candidates",
  summary: "One central talent database with a single record per person.",
  plannedPhase: 3,
  plannedPhaseLabel: "Available — needs a connected workspace",
  placeholderTitle: "Connect a workspace to use this module",
  capabilities: [
    "Search and filter candidate profiles by function, region, skills and source",
    "Experience, education and skills with evidence per item",
    "Source provenance and collection date on every profile",
    "One candidate linked to multiple vacancies",
  ],
  guardrails: [
    "Missing information is shown as unknown, never guessed.",
    "Supports source-level deletion and update requests (GDPR).",
  ],
};
