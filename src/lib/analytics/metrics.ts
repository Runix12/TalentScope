import { WEEKLY_TARGET } from "@/lib/automation/summary";
import { AUTOMATION_TIME_ZONE, isoWeekKey } from "@/lib/automation/week";
import type { PipelineStage } from "@/lib/validation/pipeline";

/**
 * Pure analytics calculations (no I/O), unit-tested in tests/unit/analytics.test.ts.
 * Inputs are rows already limited to one organization by RLS. Outputs are counts
 * and shares only; no names or contact details.
 */

const DAY_MS = 86_400_000;

export interface WeekCount {
  week: string;
  /** Monday of the week (YYYY-MM-DD, Brussels calendar). */
  monday: string;
  count: number;
}

function brusselsDay(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: AUTOMATION_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** The last `weeks` ISO weeks (oldest first) up to and including the week of `now`. */
export function recentWeeks(now: Date, weeks: number): { week: string; monday: string }[] {
  const today = new Date(`${brusselsDay(now)}T12:00:00Z`);
  const weekday = today.getUTCDay() || 7;
  const monday = new Date(today.getTime() - (weekday - 1) * DAY_MS);
  const out: { week: string; monday: string }[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(monday.getTime() - i * 7 * DAY_MS);
    out.push({ week: isoWeekKey(d, "UTC"), monday: d.toISOString().slice(0, 10) });
  }
  return out;
}

/** New candidate profiles per ISO week (Brussels time). Weeks without profiles count 0. */
export function weeklyYield(createdAt: string[], now: Date, weeks = 12): WeekCount[] {
  const counts = new Map<string, number>();
  for (const value of createdAt) {
    const key = isoWeekKey(new Date(value));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return recentWeeks(now, weeks).map((w) => ({ ...w, count: counts.get(w.week) ?? 0 }));
}

export interface YieldSummary {
  average: number;
  weeksWithinTarget: number;
  weeksBelowTarget: number;
  weeksAboveTarget: number;
}

/** Complete weeks only: the current, unfinished week is left out. */
export function yieldSummary(weeks: WeekCount[]): YieldSummary {
  const complete = weeks.slice(0, -1);
  const total = complete.reduce((sum, w) => sum + w.count, 0);
  return {
    average: complete.length ? Math.round((total / complete.length) * 10) / 10 : 0,
    weeksWithinTarget: complete.filter(
      (w) => w.count >= WEEKLY_TARGET.min && w.count <= WEEKLY_TARGET.max,
    ).length,
    weeksBelowTarget: complete.filter((w) => w.count < WEEKLY_TARGET.min).length,
    weeksAboveTarget: complete.filter((w) => w.count > WEEKLY_TARGET.max).length,
  };
}

export interface ScoreBucket {
  label: string;
  count: number;
}

/** Match scores in bands of 20; matches without a score are counted separately, never as 0. */
export function scoreDistribution(scores: (number | null)[]): {
  buckets: ScoreBucket[];
  unscored: number;
} {
  const bands = [0, 20, 40, 60, 80];
  const buckets = bands.map((low) => ({
    label: `${low}–${low === 80 ? 100 : low + 19}`,
    count: 0,
  }));
  let unscored = 0;
  for (const score of scores) {
    if (score === null || Number.isNaN(score)) {
      unscored += 1;
      continue;
    }
    const index = Math.min(4, Math.max(0, Math.floor(score / 20)));
    buckets[index].count += 1;
  }
  return { buckets, unscored };
}

/** The forward path through the pipeline; not_interested and archived are exits, not steps. */
export const FUNNEL_STAGES = [
  "discovered",
  "to_review",
  "shortlisted",
  "approved_for_contact",
  "contacted",
  "responded",
  "interview",
  "hired",
] as const satisfies readonly PipelineStage[];

export interface FunnelStep {
  stage: (typeof FUNNEL_STAGES)[number];
  /** Matches that ever reached this stage or a later one. */
  reached: number;
  /** Share of all matches (0–1). */
  share: number;
}

/**
 * Pipeline conversion: for every match, the furthest forward stage it ever
 * reached (current stage and stage history). A match counts for that stage and
 * every stage before it.
 */
export function pipelineFunnel(
  matches: { id: string; stage: PipelineStage }[],
  events: { job_match_id: string; to_stage: PipelineStage }[],
): FunnelStep[] {
  const rank = new Map<PipelineStage, number>(FUNNEL_STAGES.map((s, i) => [s, i]));
  const furthest = new Map<string, number>();
  const bump = (id: string, stage: PipelineStage) => {
    const r = rank.get(stage);
    if (r === undefined) return;
    furthest.set(id, Math.max(furthest.get(id) ?? 0, r));
  };
  const ids = new Set(matches.map((m) => m.id));
  for (const m of matches) {
    furthest.set(m.id, furthest.get(m.id) ?? 0);
    bump(m.id, m.stage);
  }
  for (const e of events) if (ids.has(e.job_match_id)) bump(e.job_match_id, e.to_stage);
  const total = matches.length;
  return FUNNEL_STAGES.map((stage, index) => {
    let reached = 0;
    for (const r of furthest.values()) if (r >= index) reached += 1;
    return { stage, reached, share: total ? reached / total : 0 };
  });
}

export interface SourcePerformance {
  provider: string;
  profiles: number;
  /** Profiles with at least one match that reached "shortlisted" or later. */
  shortlisted: number;
  /** Profiles with at least one match that reached "contacted" or later. */
  contacted: number;
}

export function sourcePerformance(
  sources: { provider: string; candidate_id: string }[],
  candidateFurthestStage: Map<string, number>,
): SourcePerformance[] {
  const shortlistedRank = FUNNEL_STAGES.indexOf("shortlisted");
  const contactedRank = FUNNEL_STAGES.indexOf("contacted");
  const byProvider = new Map<string, Set<string>>();
  for (const s of sources) {
    const set = byProvider.get(s.provider) ?? new Set<string>();
    set.add(s.candidate_id);
    byProvider.set(s.provider, set);
  }
  return [...byProvider.entries()]
    .map(([provider, ids]) => {
      let shortlisted = 0;
      let contacted = 0;
      for (const id of ids) {
        const r = candidateFurthestStage.get(id) ?? -1;
        if (r >= shortlistedRank) shortlisted += 1;
        if (r >= contactedRank) contacted += 1;
      }
      return { provider, profiles: ids.size, shortlisted, contacted };
    })
    .sort((a, b) => b.profiles - a.profiles || a.provider.localeCompare(b.provider));
}

/** Furthest forward stage per candidate over all of their matches. */
export function furthestStagePerCandidate(
  matches: { id: string; candidate_id: string; stage: PipelineStage }[],
  events: { job_match_id: string; to_stage: PipelineStage }[],
): Map<string, number> {
  const rank = new Map<PipelineStage, number>(FUNNEL_STAGES.map((s, i) => [s, i]));
  const candidateOf = new Map(matches.map((m) => [m.id, m.candidate_id]));
  const out = new Map<string, number>();
  const bump = (candidateId: string | undefined, stage: PipelineStage) => {
    const r = rank.get(stage);
    if (candidateId === undefined || r === undefined) return;
    out.set(candidateId, Math.max(out.get(candidateId) ?? -1, r));
  };
  for (const m of matches) bump(m.candidate_id, m.stage);
  for (const e of events) bump(candidateOf.get(e.job_match_id), e.to_stage);
  return out;
}

export interface QualityMetric {
  id: string;
  label: string;
  count: number;
  total: number;
  /** "higher" when a high share is good, "lower" when a high share needs attention. */
  better: "higher" | "lower";
}

export interface CandidateQualityRow {
  id: string;
  hasContact: boolean;
  region: string | null;
  languages: string[];
  experienceCount: number;
  skillCount: number;
  verifiedSkillCount: number;
}

/** Profiles whose newest source is older than this are stale. */
export const STALE_AFTER_DAYS = 365;

export function dataQuality(
  candidates: CandidateQualityRow[],
  newestSourceAt: Map<string, string>,
  now: Date,
): QualityMetric[] {
  const total = candidates.length;
  const staleBefore = now.getTime() - STALE_AFTER_DAYS * DAY_MS;
  const count = (fn: (c: CandidateQualityRow) => boolean) => candidates.filter(fn).length;
  return [
    {
      id: "experience",
      label: "With work experience",
      count: count((c) => c.experienceCount > 0),
      total,
      better: "higher",
    },
    {
      id: "skills",
      label: "With skills",
      count: count((c) => c.skillCount > 0),
      total,
      better: "higher",
    },
    {
      id: "verified",
      label: "With at least one verified skill",
      count: count((c) => c.verifiedSkillCount > 0),
      total,
      better: "higher",
    },
    {
      id: "region",
      label: "With a region",
      count: count((c) => c.region !== null),
      total,
      better: "higher",
    },
    {
      id: "languages",
      label: "With languages",
      count: count((c) => c.languages.length > 0),
      total,
      better: "higher",
    },
    {
      id: "contact",
      label: "With contact details",
      count: count((c) => c.hasContact),
      total,
      better: "higher",
    },
    {
      id: "stale",
      label: `Source older than ${STALE_AFTER_DAYS / 365 === 1 ? "a year" : `${STALE_AFTER_DAYS} days`}`,
      count: count((c) => {
        const at = newestSourceAt.get(c.id);
        return at !== undefined && new Date(at).getTime() < staleBefore;
      }),
      total,
      better: "lower",
    },
    {
      id: "no_source",
      label: "Without a source record",
      count: count((c) => !newestSourceAt.has(c.id)),
      total,
      better: "lower",
    },
  ];
}
