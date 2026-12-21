import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { assessMatch } from "@/features/matching/assess.server";
import { loadMatchForAi, matchInputHash } from "@/features/matching/queries.server";
import type { AiProvider } from "@/lib/ai/provider.server";
import {
  LOW_FLOW_THRESHOLD,
  NOTICE_DEADLINE_DAYS,
  WEEKLY_TARGET,
  runStateSchema,
  summaryLines,
  weeklySummarySchema,
  type RunState,
  type WeeklySummary,
} from "@/lib/automation/summary";
import type { Database, Json } from "@/types/database";

type Admin = SupabaseClient<Database>;

/** A worker that has not touched a run for this long is presumed gone; another may take over. */
export const HEARTBEAT_STALE_MS = 5 * 60_000;
/** Unexpected errors tolerated before a run is marked failed (retries come from the next call). */
const MAX_RUN_ERRORS = 3;
/** Most matches examined per run. */
const MAX_MATCHES_PER_RUN = 400;
const ACTIVE_STAGES = ["discovered", "to_review"] as const;
const DAY_MS = 86_400_000;

export const NO_API_SOURCES_NOTE =
  "No authorized API source is approved yet, so no profiles were collected automatically. Use the controlled CSV import for permitted lists.";

export interface AutomationSettings {
  weeklyEnabled: boolean;
  aiMatchingEnabled: boolean;
  maxAssessmentsPerRun: number;
}

export const DEFAULT_AUTOMATION_SETTINGS: AutomationSettings = {
  weeklyEnabled: false,
  aiMatchingEnabled: true,
  maxAssessmentsPerRun: 25,
};

export type RunStatus = "running" | "completed" | "failed" | "skipped";

type RunRow = Database["public"]["Tables"]["automation_runs"]["Row"];

export interface RunReport {
  id: string;
  organizationId: string;
  runKey: string;
  status: RunStatus;
  done: boolean;
  summary: WeeklySummary | null;
  lines: string[];
}

export interface EngineContext {
  admin: Admin;
  provider: AiProvider | null;
  /** Epoch milliseconds after which no new work is started in this call. */
  deadline: number;
}

export async function loadAutomationSettings(
  admin: Admin,
  organizationId: string,
): Promise<AutomationSettings> {
  const { data } = await admin
    .from("automation_settings")
    .select("weekly_enabled, ai_matching_enabled, max_assessments_per_run")
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (!data) return DEFAULT_AUTOMATION_SETTINGS;
  return {
    weeklyEnabled: data.weekly_enabled,
    aiMatchingEnabled: data.ai_matching_enabled,
    maxAssessmentsPerRun: data.max_assessments_per_run,
  };
}

function parseState(value: Json): RunState {
  const parsed = runStateSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : { step: "sources" };
}

function report(run: RunRow): RunReport {
  const summary = run.summary ? weeklySummarySchema.safeParse(run.summary) : null;
  const status = run.status as RunStatus;
  return {
    id: run.id,
    organizationId: run.organization_id,
    runKey: run.run_key,
    status,
    done: status !== "running",
    summary: summary?.success ? summary.data : null,
    lines: summary?.success ? summaryLines(summary.data) : [],
  };
}

/** Creates the run for this key, or returns the existing one (idempotent). */
export async function ensureRun(
  admin: Admin,
  organizationId: string,
  trigger: "schedule" | "manual",
  runKey: string,
  requestedBy: string | null,
): Promise<RunRow | null> {
  await admin.from("automation_runs").upsert(
    {
      organization_id: organizationId,
      trigger,
      run_key: runKey,
      requested_by: requestedBy,
    },
    { onConflict: "organization_id,run_key", ignoreDuplicates: true },
  );
  const { data } = await admin
    .from("automation_runs")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("run_key", runKey)
    .maybeSingle();
  return data;
}

/** Takes the run's lock when nobody else holds it (no heartbeat, or a stale one). */
async function claimRun(admin: Admin, runId: string): Promise<boolean> {
  const now = Date.now();
  const stale = new Date(now - HEARTBEAT_STALE_MS).toISOString();
  const { data } = await admin
    .from("automation_runs")
    .update({ heartbeat_at: new Date(now).toISOString() })
    .eq("id", runId)
    .eq("status", "running")
    .or(`heartbeat_at.is.null,heartbeat_at.lt.${stale}`)
    .select("id");
  return (data?.length ?? 0) === 1;
}

async function saveState(admin: Admin, runId: string, state: RunState): Promise<void> {
  const { error } = await admin
    .from("automation_runs")
    .update({
      state: state as unknown as NonNullable<Json>,
      heartbeat_at: new Date().toISOString(),
    })
    .eq("id", runId)
    .eq("status", "running");
  if (error) throw new Error("Run progress could not be saved.");
}

async function countRows(
  query: PromiseLike<{ count: number | null; error: unknown }>,
): Promise<number> {
  const { count, error } = await query;
  if (error) throw new Error("A summary count could not be read.");
  return count ?? 0;
}

// ---------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------

/**
 * AI match assessments for matches waiting in the first two stages of open
 * vacancies, where no assessment exists yet for the current profile, vacancy
 * and prompt version. Stops at the cap. Never changes a pipeline stage.
 * Returns false when the time budget ran out first.
 */
async function runMatchingStep(
  ctx: EngineContext,
  run: RunRow,
  state: RunState,
  settings: AutomationSettings,
): Promise<boolean> {
  const matching =
    state.matching ??
    ({
      enabled: settings.aiMatchingEnabled && ctx.provider !== null,
      cap: settings.maxAssessmentsPerRun,
      assessed: 0,
      failed: 0,
      upToDate: 0,
      tried: [],
      note: !settings.aiMatchingEnabled
        ? "AI matching is switched off in Settings."
        : ctx.provider === null
          ? "AI is not configured on this server."
          : undefined,
    } satisfies NonNullable<RunState["matching"]>);
  state.matching = matching;
  if (!matching.enabled || matching.cap === 0) return true;

  const { data: jobs, error: jobsError } = await ctx.admin
    .from("jobs")
    .select("id")
    .eq("organization_id", run.organization_id)
    .eq("status", "open");
  if (jobsError) throw new Error("Open vacancies could not be read.");
  if (!jobs?.length) return true;

  const { data: matches, error: matchesError } = await ctx.admin
    .from("job_matches")
    .select("id")
    .eq("organization_id", run.organization_id)
    .in("stage", [...ACTIVE_STAGES])
    .in(
      "job_id",
      jobs.map((j) => j.id),
    )
    .order("created_at", { ascending: true })
    .limit(MAX_MATCHES_PER_RUN);
  if (matchesError) throw new Error("Matches could not be read.");

  const tried = new Set(matching.tried);
  for (const { id } of matches ?? []) {
    if (tried.has(id)) continue;
    if (matching.assessed + matching.failed >= matching.cap) {
      matching.note = `Stopped at the limit of ${matching.cap} assessments per run.`;
      return true;
    }
    if (Date.now() > ctx.deadline) return false;

    const match = await loadMatchForAi(ctx.admin, id);
    matching.tried.push(id);
    tried.add(id);
    if (!match || match.organizationId !== run.organization_id) continue;
    if (match.job.requirements.length === 0) continue;

    const { data: existing } = await ctx.admin
      .from("ai_assessments")
      .select("id")
      .eq("organization_id", run.organization_id)
      .eq("entity_type", "job_match")
      .eq("entity_id", id)
      .eq("input_hash", matchInputHash(match.input))
      .limit(1);
    if (existing?.length) {
      matching.upToDate += 1;
    } else {
      const outcome = await assessMatch(ctx.admin, ctx.provider!, match, null);
      if (outcome.ok) matching.assessed += 1;
      else matching.failed += 1;
    }
    await saveState(ctx.admin, run.id, state);
  }
  return true;
}

/** Counts for the weekly summary. No names, no contact details. */
export async function buildWeeklySummary(
  admin: Admin,
  organizationId: string,
  state: RunState,
  now: Date = new Date(),
): Promise<WeeklySummary> {
  const periodStart = new Date(now.getTime() - 7 * DAY_MS).toISOString();
  const noticeDeadline = new Date(now.getTime() - NOTICE_DEADLINE_DAYS * DAY_MS).toISOString();
  const today = now.toISOString().slice(0, 10);
  const org = organizationId;

  const [
    newCandidates,
    sources,
    awaitingReview,
    importRowsNeedingReview,
    privacyNoticesPending,
    privacyNoticesOverdue,
    retentionExpired,
    overdueTasks,
    openJobs,
    recentMatches,
  ] = await Promise.all([
    countRows(
      admin
        .from("candidates")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", org)
        .gte("created_at", periodStart),
    ),
    admin
      .from("candidate_sources")
      .select("provider, candidate_id, candidates!inner(created_at)")
      .eq("organization_id", org)
      .gte("candidates.created_at", periodStart)
      .limit(5000),
    countRows(
      admin
        .from("job_matches")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", org)
        .in("stage", [...ACTIVE_STAGES]),
    ),
    countRows(
      admin
        .from("sourcing_results")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", org)
        .eq("result_status", "needs_review")
        .gte("created_at", periodStart),
    ),
    countRows(
      admin
        .from("consent_records")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", org)
        .eq("notice_status", "not_sent")
        .is("objection_at", null)
        .is("withdrawal_at", null),
    ),
    countRows(
      admin
        .from("consent_records")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", org)
        .eq("notice_status", "not_sent")
        .is("objection_at", null)
        .is("withdrawal_at", null)
        .lt("created_at", noticeDeadline),
    ),
    countRows(
      admin
        .from("candidate_retention")
        .select("candidate_id", { count: "exact", head: true })
        .eq("organization_id", org)
        .eq("retention_expired", true),
    ),
    countRows(
      admin
        .from("tasks")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", org)
        .eq("status", "open")
        .lt("due_date", today),
    ),
    admin
      .from("jobs")
      .select("id, title")
      .eq("organization_id", org)
      .eq("status", "open")
      .order("title"),
    admin
      .from("job_matches")
      .select("job_id")
      .eq("organization_id", org)
      .gte("created_at", periodStart)
      .limit(10000),
  ]);
  if (sources.error || openJobs.error || recentMatches.error) {
    throw new Error("Summary data could not be read.");
  }

  // One count per new candidate and provider (a candidate with two sources of one provider counts once).
  const byProvider = new Map<string, Set<string>>();
  for (const row of sources.data ?? []) {
    const set = byProvider.get(row.provider) ?? new Set<string>();
    set.add(row.candidate_id);
    byProvider.set(row.provider, set);
  }
  const perJob = new Map<string, number>();
  for (const row of recentMatches.data ?? [])
    perJob.set(row.job_id, (perJob.get(row.job_id) ?? 0) + 1);

  return weeklySummarySchema.parse({
    periodStart,
    periodEnd: now.toISOString(),
    newCandidates,
    newCandidatesByProvider: [...byProvider.entries()]
      .map(([provider, ids]) => ({ provider, count: ids.size }))
      .sort((a, b) => b.count - a.count || a.provider.localeCompare(b.provider)),
    target: WEEKLY_TARGET,
    awaitingReview,
    importRowsNeedingReview,
    privacyNoticesPending,
    privacyNoticesOverdue,
    retentionExpired,
    overdueTasks,
    openVacancies: openJobs.data?.length ?? 0,
    lowFlowVacancies: (openJobs.data ?? [])
      .map((job) => ({ title: job.title, newMatches: perJob.get(job.id) ?? 0 }))
      .filter((job) => job.newMatches < LOW_FLOW_THRESHOLD)
      .slice(0, 20),
    assessments: {
      enabled: state.matching?.enabled ?? false,
      assessed: state.matching?.assessed ?? 0,
      failed: state.matching?.failed ?? 0,
      note: state.matching?.note,
    },
    sources: state.sources ?? { apiAdapters: 0, note: NO_API_SOURCES_NOTE },
  });
}

// ---------------------------------------------------------------------------
// Run processing
// ---------------------------------------------------------------------------

async function reload(admin: Admin, runId: string): Promise<RunRow> {
  const { data, error } = await admin.from("automation_runs").select("*").eq("id", runId).single();
  if (error || !data) throw new Error("The run could not be read.");
  return data;
}

/**
 * Advances one run as far as the time budget allows. Safe to call again and
 * again: finished steps are not repeated, a run held by another worker is left
 * alone, and a finished run is only reported.
 */
export async function advanceRun(ctx: EngineContext, initial: RunRow): Promise<RunReport> {
  if (initial.status !== "running") return report(initial);
  if (!(await claimRun(ctx.admin, initial.id))) return report(initial);

  const run = initial;
  const state = parseState(run.state);
  try {
    const settings = await loadAutomationSettings(ctx.admin, run.organization_id);

    if (state.step === "sources") {
      // Authorized API adapters plug in here once one is approved (blueprint §8.1).
      state.sources = { apiAdapters: 0, note: NO_API_SOURCES_NOTE };
      state.step = "matching";
      await saveState(ctx.admin, run.id, state);
    }

    if (state.step === "matching") {
      const finished = await runMatchingStep(ctx, run, state, settings);
      if (!finished) {
        await saveState(ctx.admin, run.id, state);
        await ctx.admin.from("automation_runs").update({ heartbeat_at: null }).eq("id", run.id);
        return report(await reload(ctx.admin, run.id));
      }
      state.step = "summary";
      await saveState(ctx.admin, run.id, state);
    }

    if (state.step === "summary") {
      const summary = await buildWeeklySummary(ctx.admin, run.organization_id, state);
      state.step = "done";
      const { error } = await ctx.admin
        .from("automation_runs")
        .update({
          state: state as unknown as NonNullable<Json>,
          summary: summary as unknown as NonNullable<Json>,
          status: "completed",
          completed_at: new Date().toISOString(),
          heartbeat_at: null,
        })
        .eq("id", run.id)
        .eq("status", "running");
      if (error) throw new Error("The run could not be completed.");
    }
    return report(await reload(ctx.admin, run.id));
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Unexpected error.";
    const current = await reload(ctx.admin, run.id).catch(() => run);
    const errors = Array.isArray(current.errors) ? [...current.errors] : [];
    errors.push({ at: new Date().toISOString(), step: state.step, message: message.slice(0, 300) });
    const failed = errors.length >= MAX_RUN_ERRORS;
    await ctx.admin
      .from("automation_runs")
      .update({
        errors: errors as unknown as NonNullable<Json>,
        heartbeat_at: null,
        ...(failed ? { status: "failed", completed_at: new Date().toISOString() } : {}),
      })
      .eq("id", run.id)
      .eq("status", "running");
    return report(await reload(ctx.admin, run.id).catch(() => current));
  }
}

/**
 * The scheduled weekly run: one run per organization that switched it on,
 * keyed by ISO week so a repeated call never processes a week twice.
 */
export async function advanceWeeklyRuns(ctx: EngineContext, runKey: string): Promise<RunReport[]> {
  const { data: enabled, error } = await ctx.admin
    .from("automation_settings")
    .select("organization_id")
    .eq("weekly_enabled", true);
  if (error) throw new Error("Automation settings could not be read.");

  const reports: RunReport[] = [];
  for (const { organization_id: organizationId } of enabled ?? []) {
    const run = await ensureRun(ctx.admin, organizationId, "schedule", runKey, null);
    if (!run) continue;
    if (Date.now() > ctx.deadline) {
      reports.push(report(run));
      continue;
    }
    reports.push(await advanceRun(ctx, run));
  }
  return reports;
}

/** Latest runs of an organization, read with the caller's client (RLS applies). */
export function runReport(run: RunRow): RunReport {
  return report(run);
}
