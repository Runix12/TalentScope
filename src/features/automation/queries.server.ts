import "server-only";

import { getAuthContext } from "@/lib/auth/session.server";
import { weeklySummarySchema, type WeeklySummary } from "@/lib/automation/summary";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  DEFAULT_AUTOMATION_SETTINGS,
  type AutomationSettings,
  type RunStatus,
} from "./engine.server";

export interface AutomationRunRow {
  id: string;
  trigger: "schedule" | "manual";
  runKey: string;
  status: RunStatus;
  startedAt: string;
  completedAt: string | null;
  requestedBy: string | null;
  summary: WeeklySummary | null;
  errorCount: number;
  step: string | null;
}

function toRow(row: {
  id: string;
  trigger: string;
  run_key: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  summary: unknown;
  errors: unknown;
  state: unknown;
  profiles: { full_name: string | null; email: string } | null;
}): AutomationRunRow {
  const summary = row.summary ? weeklySummarySchema.safeParse(row.summary) : null;
  const step =
    row.state && typeof row.state === "object" && "step" in row.state
      ? String((row.state as { step: unknown }).step)
      : null;
  return {
    id: row.id,
    trigger: row.trigger as AutomationRunRow["trigger"],
    runKey: row.run_key,
    status: row.status as RunStatus,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    requestedBy: row.profiles ? (row.profiles.full_name ?? row.profiles.email) : null,
    summary: summary?.success ? summary.data : null,
    errorCount: Array.isArray(row.errors) ? row.errors.length : 0,
    step,
  };
}

const RUN_COLUMNS =
  "id, trigger, run_key, status, started_at, completed_at, summary, errors, state, profiles:requested_by(full_name, email)";

/** Most recent runs of the signed-in user's organization (RLS applies). */
export async function listAutomationRuns(limit = 10): Promise<AutomationRunRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("automation_runs")
    .select(RUN_COLUMNS)
    .order("started_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map(toRow);
}

/** The latest completed run with a summary, for the dashboard. */
export async function getLatestSummary(): Promise<AutomationRunRow | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("automation_runs")
    .select(RUN_COLUMNS)
    .eq("status", "completed")
    .not("summary", "is", null)
    .order("completed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? toRow(data) : null;
}

export async function getAutomationSettings(): Promise<AutomationSettings | null> {
  const auth = await getAuthContext();
  if (auth.status !== "member") return null;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("automation_settings")
    .select("weekly_enabled, ai_matching_enabled, max_assessments_per_run")
    .eq("organization_id", auth.profile.organizationId)
    .maybeSingle();
  if (!data) return DEFAULT_AUTOMATION_SETTINGS;
  return {
    weeklyEnabled: data.weekly_enabled,
    aiMatchingEnabled: data.ai_matching_enabled,
    maxAssessmentsPerRun: data.max_assessments_per_run,
  };
}
