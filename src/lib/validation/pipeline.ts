import { z } from "zod";

/**
 * Recruitment stages (blueprint §7). A stage belongs to a candidate–job match,
 * never to the candidate globally.
 */
export const pipelineStageSchema = z.enum([
  "discovered",
  "to_review",
  "shortlisted",
  "approved_for_contact",
  "contacted",
  "responded",
  "interview",
  "hired",
  "not_interested",
  "archived",
]);
export type PipelineStage = z.infer<typeof pipelineStageSchema>;

export const PIPELINE_STAGES: readonly { id: PipelineStage; label: string; description: string }[] =
  [
    {
      id: "discovered",
      label: "Discovered",
      description: "Found through an authorized source; not yet reviewed.",
    },
    {
      id: "to_review",
      label: "To review",
      description: "Recruiter needs to verify profile quality and relevance.",
    },
    {
      id: "shortlisted",
      label: "Shortlisted",
      description: "Recruiter considers the candidate potentially suitable.",
    },
    {
      id: "approved_for_contact",
      label: "Approved for contact",
      description: "Recruiter approved the next contact step.",
    },
    { id: "contacted", label: "Contacted", description: "An outreach attempt has been recorded." },
    { id: "responded", label: "Responded", description: "Candidate has replied." },
    { id: "interview", label: "Interview", description: "Candidate is in an interview process." },
    { id: "hired", label: "Hired", description: "Successful outcome recorded." },
    {
      id: "not_interested",
      label: "Not interested",
      description: "Candidate declined or is not interested.",
    },
    {
      id: "archived",
      label: "Archived",
      description: "No active process; retention rules still apply.",
    },
  ];

/**
 * Stages that represent a consequential recruitment decision. Moving a match
 * into one of these always requires an explicit recruiter action — never an
 * automated (AI or workflow) transition.
 */
export const RECRUITER_DECISION_STAGES: ReadonlySet<PipelineStage> = new Set([
  "shortlisted",
  "approved_for_contact",
  "contacted",
  "interview",
  "hired",
  "not_interested",
  "archived",
]);

export type TransitionActor = "recruiter" | "system";

/** Automated actors may only place records in discovery/review stages. */
export function isTransitionAllowed(to: PipelineStage, actor: TransitionActor): boolean {
  if (actor === "recruiter") return true;
  return !RECRUITER_DECISION_STAGES.has(to);
}

/** Stages counted as "awaiting review" on the dashboard. */
export const AWAITING_REVIEW_STAGES: ReadonlySet<PipelineStage> = new Set([
  "discovered",
  "to_review",
]);

/** Stages of an ongoing process (board columns); the rest are closed outcomes. */
export const ACTIVE_PIPELINE_STAGES = PIPELINE_STAGES.filter(
  (s) => s.id !== "not_interested" && s.id !== "archived",
);
export const CLOSED_PIPELINE_STAGES = PIPELINE_STAGES.filter(
  (s) => s.id === "not_interested" || s.id === "archived",
);
