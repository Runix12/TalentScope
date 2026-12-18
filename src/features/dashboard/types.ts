import type { FunctionGroup, JobStatus, PipelineStage, Region } from "@/lib/validation";

export interface VacancySummary {
  id: string;
  title: string;
  functionGroup: FunctionGroup;
  region: Region;
  location: string;
  status: JobStatus;
  openedOn: string; // ISO date
}

export interface CandidateDiscovery {
  id: string;
  /** Display label. Demo data uses fictional placeholders, never real names. */
  label: string;
  headline: string;
  functionGroup: FunctionGroup;
  region: Region | "unknown";
  vacancyId: string;
  stage: PipelineStage;
  sourceLabel: string;
  discoveredOn: string; // ISO date
}

export type SourcingRunStatus = "completed" | "running" | "failed" | "queued";

export interface SourcingRunSummary {
  id: string;
  vacancyId: string;
  sourceLabel: string;
  status: SourcingRunStatus;
  startedAt: string; // ISO datetime
  profilesFound: number;
  newProfiles: number;
  duplicatesSkipped: number;
}

export interface DashboardData {
  isDemo: boolean;
  /** Date the "this week" metrics are computed against. */
  referenceDate: string;
  vacancies: readonly VacancySummary[];
  candidates: readonly CandidateDiscovery[];
  sourcingRuns: readonly SourcingRunSummary[];
}
