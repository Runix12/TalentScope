import "server-only";

import { DEMO_DASHBOARD_DATA } from "@/features/dashboard/demo-data";
import { startOfIsoWeek } from "@/features/dashboard/metrics";
import type { DashboardData } from "@/features/dashboard/types";
import { getAuthContext } from "@/lib/auth/session.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { providerLabel } from "@/lib/validation/candidate";
import type { Region } from "@/lib/validation/common";
import { brusselsToday } from "@/lib/validation/crm";
import type { FunctionGroup } from "@/lib/validation/job";

/**
 * Dashboard data. Demo mode (no Supabase project) returns the labelled demo
 * dataset; members get their own organization's data (scoped by RLS).
 */
export async function getDashboardData(): Promise<DashboardData> {
  const auth = await getAuthContext();
  if (auth.status === "demo") return DEMO_DASHBOARD_DATA;
  const supabase = await createSupabaseServerClient();
  if (auth.status !== "member" || !supabase) {
    return {
      isDemo: false,
      referenceDate: brusselsToday(),
      vacancies: [],
      candidates: [],
      sourcingRuns: [],
    };
  }

  const referenceDate = brusselsToday();
  const weekStart = startOfIsoWeek(referenceDate).toISOString();
  const [jobs, matches, total, newThisWeek] = await Promise.all([
    supabase
      .from("jobs")
      .select("id, title, function_group, region, location, status, created_at")
      .neq("status", "closed")
      .order("created_at", { ascending: false }),
    supabase
      .from("job_matches")
      .select(
        "id, job_id, stage, created_at, candidates(id, full_name, headline, region, candidate_sources(provider))",
      )
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("candidates").select("id", { count: "exact", head: true }),
    supabase
      .from("candidates")
      .select("id", { count: "exact", head: true })
      .gte("created_at", weekStart),
  ]);

  const vacancies = (jobs.data ?? []).map((j) => ({
    id: j.id,
    title: j.title,
    functionGroup: j.function_group as FunctionGroup,
    region: j.region as Region | null,
    location: j.location,
    status: j.status,
    openedOn: j.created_at.slice(0, 10),
  }));
  const functionGroupOf = new Map(vacancies.map((v) => [v.id, v.functionGroup]));

  return {
    isDemo: false,
    referenceDate,
    vacancies,
    candidates: (matches.data ?? [])
      .filter((m) => functionGroupOf.has(m.job_id))
      .map((m) => ({
        id: m.id,
        candidateId: m.candidates?.id,
        label: m.candidates?.full_name ?? "Candidate",
        headline: m.candidates?.headline ?? null,
        functionGroup: functionGroupOf.get(m.job_id)!,
        region: (m.candidates?.region ?? "unknown") as Region | "unknown",
        vacancyId: m.job_id,
        stage: m.stage,
        sourceLabel: providerLabel(m.candidates?.candidate_sources?.[0]?.provider ?? "unknown"),
        discoveredOn: m.created_at,
      })),
    sourcingRuns: [],
    profiles: { total: total.count ?? 0, newThisWeek: newThisWeek.count ?? 0 },
  };
}
