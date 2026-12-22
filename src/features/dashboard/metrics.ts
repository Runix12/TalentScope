import type {
  CandidateDiscovery,
  DashboardData,
  SourcingRunSummary,
  VacancySummary,
} from "@/features/dashboard/types";
import { AWAITING_REVIEW_STAGES, type PipelineStage } from "@/lib/validation";

/** Stages that no longer count as an active process for a vacancy. */
const INACTIVE_STAGES: ReadonlySet<PipelineStage> = new Set([
  "hired",
  "not_interested",
  "archived",
]);

/** Vacancies with fewer active candidates than this are flagged as low flow. */
export const LOW_FLOW_THRESHOLD = 2;

/** Monday 00:00 UTC of the ISO week containing `isoDate` (YYYY-MM-DD or full ISO). */
export function startOfIsoWeek(isoDate: string): Date {
  const date = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  const day = date.getUTCDay(); // 0 = Sunday
  const diff = day === 0 ? -6 : 1 - day;
  date.setUTCDate(date.getUTCDate() + diff);
  return date;
}

export function isInSameIsoWeek(isoDate: string, referenceDate: string): boolean {
  const start = startOfIsoWeek(referenceDate);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 7);
  const value = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  return value >= start && value < end;
}

export interface VacancyOverviewRow {
  vacancy: VacancySummary;
  activeCandidates: number;
  awaitingReview: number;
  newThisWeek: number;
  lowFlow: boolean;
}

export interface DashboardMetrics {
  activeVacancies: number;
  totalCandidateProfiles: number;
  newCandidatesThisWeek: number;
  candidatesAwaitingReview: number;
  recentSourcingRuns: readonly SourcingRunSummary[];
  recentDiscoveries: readonly CandidateDiscovery[];
  vacancyOverview: readonly VacancyOverviewRow[];
}

const byDateDesc =
  <T>(get: (item: T) => string) =>
  (a: T, b: T) =>
    get(b).localeCompare(get(a));

export function computeDashboardMetrics(data: DashboardData, limit = 5): DashboardMetrics {
  const { vacancies, candidates, sourcingRuns, referenceDate } = data;

  const vacancyOverview = vacancies
    .filter((vacancy) => vacancy.status === "open" || vacancy.status === "paused")
    .map((vacancy) => {
      const linked = candidates.filter((c) => c.vacancyId === vacancy.id);
      const activeCandidates = linked.filter((c) => !INACTIVE_STAGES.has(c.stage)).length;
      return {
        vacancy,
        activeCandidates,
        awaitingReview: linked.filter((c) => AWAITING_REVIEW_STAGES.has(c.stage)).length,
        newThisWeek: linked.filter((c) => isInSameIsoWeek(c.discoveredOn, referenceDate)).length,
        lowFlow: vacancy.status === "open" && activeCandidates < LOW_FLOW_THRESHOLD,
      };
    });

  return {
    activeVacancies: vacancies.filter((v) => v.status === "open").length,
    totalCandidateProfiles: data.profiles?.total ?? candidates.length,
    newCandidatesThisWeek:
      data.profiles?.newThisWeek ??
      candidates.filter((c) => isInSameIsoWeek(c.discoveredOn, referenceDate)).length,
    candidatesAwaitingReview: candidates.filter((c) => AWAITING_REVIEW_STAGES.has(c.stage)).length,
    recentSourcingRuns: [...sourcingRuns].sort(byDateDesc((r) => r.startedAt)).slice(0, limit),
    recentDiscoveries: [...candidates].sort(byDateDesc((c) => c.discoveredOn)).slice(0, limit),
    vacancyOverview,
  };
}
