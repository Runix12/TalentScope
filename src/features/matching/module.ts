import type { ModuleDefinition } from "@/types/module";

export const matchingModule: ModuleDefinition = {
  id: "matching",
  title: "Matching",
  href: "/matching",
  summary: "Explainable candidate–vacancy matching with evidence and uncertainty.",
  plannedPhase: 4,
  plannedPhaseLabel: "Phase 4 — AI intelligence",
  capabilities: [
    "Versioned match score per candidate and vacancy",
    "Evidence for each criterion: experience, skills, industry, seniority, education, location",
    "Unknown information and potential gaps listed explicitly",
    "Plain-language explanation for recruiter review",
  ],
  guardrails: [
    "No automatic rejection, shortlisting or hiring.",
    "No scoring on protected or sensitive characteristics.",
    "AI outputs are validated against schemas and stored with model and prompt version.",
  ],
};
