import "server-only";

import {
  dataQuality,
  furthestStagePerCandidate,
  pipelineFunnel,
  scoreDistribution,
  sourcePerformance,
  weeklyYield,
  yieldSummary,
  type CandidateQualityRow,
  type FunnelStep,
  type QualityMetric,
  type ScoreBucket,
  type SourcePerformance,
  type WeekCount,
  type YieldSummary,
} from "@/lib/analytics/metrics";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { providerLabel } from "@/lib/validation/candidate";

/** Upper bound per query; an internal recruitment tool stays far below this. */
const ROW_LIMIT = 20_000;
const WEEKS = 12;
const DAY_MS = 86_400_000;

export interface AnalyticsData {
  generatedAt: string;
  weeks: WeekCount[];
  yield: YieldSummary;
  scores: { buckets: ScoreBucket[]; unscored: number; total: number };
  funnel: FunnelStep[];
  sources: SourcePerformance[];
  quality: QualityMetric[];
  /** True when a query hit ROW_LIMIT and figures may be incomplete. */
  truncated: boolean;
}

/** Organization-wide analytics, read with the signed-in user's client (RLS applies). */
export async function getAnalytics(now: Date = new Date()): Promise<AnalyticsData | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const since = new Date(now.getTime() - (WEEKS * 7 + 7) * DAY_MS).toISOString();

  const [recent, matches, events, sources, candidates] = await Promise.all([
    supabase.from("candidates").select("created_at").gte("created_at", since).limit(ROW_LIMIT),
    supabase.from("job_matches").select("id, candidate_id, stage, score").limit(ROW_LIMIT),
    supabase
      .from("job_match_stage_events")
      .select("job_match_id, to_stage")
      .limit(ROW_LIMIT * 2),
    supabase
      .from("candidate_sources")
      .select("provider, candidate_id, collected_at, last_checked_at")
      .limit(ROW_LIMIT),
    supabase
      .from("candidates")
      .select(
        "id, email, phone, region, languages, candidate_experience(count), candidate_skills(verification_state)",
      )
      .limit(ROW_LIMIT),
  ]);
  if (recent.error || matches.error || events.error || sources.error || candidates.error)
    return null;

  const truncated = [recent.data, matches.data, sources.data, candidates.data].some(
    (rows) => rows.length >= ROW_LIMIT,
  );

  const weeks = weeklyYield(
    recent.data.map((c) => c.created_at),
    now,
    WEEKS,
  );
  const distribution = scoreDistribution(matches.data.map((m) => m.score));
  const furthest = furthestStagePerCandidate(matches.data, events.data);

  const newestSource = new Map<string, string>();
  for (const s of sources.data) {
    const at = s.last_checked_at ?? s.collected_at;
    const current = newestSource.get(s.candidate_id);
    if (!current || at > current) newestSource.set(s.candidate_id, at);
  }
  const qualityRows: CandidateQualityRow[] = candidates.data.map((c) => ({
    id: c.id,
    hasContact: Boolean(c.email || c.phone),
    region: c.region,
    languages: c.languages,
    experienceCount: c.candidate_experience[0]?.count ?? 0,
    skillCount: c.candidate_skills.length,
    verifiedSkillCount: c.candidate_skills.filter((s) => s.verification_state !== "unverified")
      .length,
  }));

  return {
    generatedAt: now.toISOString(),
    weeks,
    yield: yieldSummary(weeks),
    scores: { ...distribution, total: matches.data.length },
    funnel: pipelineFunnel(matches.data, events.data),
    sources: sourcePerformance(sources.data, furthest).map((s) => ({
      ...s,
      provider: providerLabel(s.provider),
    })),
    quality: dataQuality(qualityRows, newestSource, now),
    truncated,
  };
}
