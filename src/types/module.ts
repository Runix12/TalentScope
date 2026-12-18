/** Describes an application module for navigation and placeholder states. */
export interface ModuleDefinition {
  id: string;
  title: string;
  href: string;
  /** One-line purpose shown in page headers. */
  summary: string;
  /** Roadmap phase (docs/blueprint.md §11) in which the module becomes functional. */
  plannedPhase: number;
  plannedPhaseLabel: string;
  /** Overrides the placeholder heading (default: "<title> is not available yet"). */
  placeholderTitle?: string;
  /** What the module will do, in recruiter terms. */
  capabilities: readonly string[];
  /** Guardrails that apply to this module (privacy, AI, sourcing rules). */
  guardrails?: readonly string[];
}
