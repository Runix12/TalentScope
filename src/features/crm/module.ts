import type { ModuleDefinition } from "@/types/module";

export const pipelineModule: ModuleDefinition = {
  id: "pipeline",
  title: "Pipeline",
  href: "/pipeline",
  summary: "Recruitment stages per candidate–vacancy match, with notes and tasks.",
  plannedPhase: 3,
  plannedPhaseLabel: "Available — needs a connected workspace",
  placeholderTitle: "Connect a workspace to use this module",
  capabilities: [
    "Stages from Discovered to Hired, tracked per vacancy",
    "Ownership, notes, structured activities and follow-up tasks",
    "Contact attempts and outcomes",
    "Audit trail of stage changes",
  ],
  guardrails: ["Consequential stage changes always require an explicit recruiter action."],
};
