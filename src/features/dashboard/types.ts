import type { FunctionGroup, JobStatus, PipelineStage, Region } from "@/lib/validation";

export interface VacancySummary {
  id: string;
  title: string;
  functionGroup: FunctionGroup;
  region: Region | null;
  location: string | null;
  status: JobStatus;
  openedOn: string; // ISO date
}

export interface CandidateDiscovery {
  id: string;
  /** Set for live data: links the entry to the candidate profile. */
  candidateId?: string;
  /** Display label. Demo data uses fictional placeholders, never real names. */
  label: string;
  headline: string | null;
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
  /**
   * Live data: profile counts from the candidates table. `candidates` then holds
   * candidate–vacancy matches, so its length is not the number of profiles.
   */
  profiles?: { total: number; newThisWeek: number };
}
