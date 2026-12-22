import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { JobStatus } from "@/lib/validation/job";

export type RunStatus = "queued" | "running" | "completed" | "failed" | "cancelled";
export type ResultStatus = "new" | "duplicate" | "updated" | "needs_review" | "skipped" | "error";

export interface RunSummary {
  id: string;
  jobId: string;
  jobTitle: string;
  source: string;
  originLabel: string | null;
  fileName: string | null;
  status: RunStatus;
  profilesFound: number;
  newProfiles: number;
  duplicatesSkipped: number;
  createdByName: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface RunResult {
  id: string;
  rowNumber: number | null;
  status: ResultStatus;
  reason: string | null;
  candidateId: string | null;
  candidateName: string | null;
}

export interface RunDetail extends RunSummary {
  note: string | null;
  columns: string[];
  rows: number | null;
  errors: { row?: number; message: string }[];
  results: RunResult[];
}

const RUN_COLUMNS =
  "id, job_id, source, status, query_config, profiles_found, new_profiles, duplicates_skipped, errors, created_at, completed_at, jobs(title), creator:profiles!sourcing_runs_created_by_fkey(full_name, email)";

type RunRow = {
  id: string;
  job_id: string;
  source: string;
  status: RunStatus;
  query_config: unknown;
  profiles_found: number;
  new_profiles: number;
  duplicates_skipped: number;
  errors: unknown;
  created_at: string;
  completed_at: string | null;
  jobs: { title: string } | null;
  creator: { full_name: string | null; email: string } | null;
};

function config(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
const str = (v: unknown) => (typeof v === "string" ? v : null);

function toSummary(row: RunRow): RunSummary {
  const c = config(row.query_config);
  return {
    id: row.id,
    jobId: row.job_id,
    jobTitle: row.jobs?.title ?? "Vacancy",
    source: row.source,
    originLabel: str(c.origin_label),
    fileName: str(c.file_name),
    status: row.status,
    profilesFound: row.profiles_found,
    newProfiles: row.new_profiles,
    duplicatesSkipped: row.duplicates_skipped,
    createdByName: row.creator ? (row.creator.full_name ?? row.creator.email) : null,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

export async function listRuns(): Promise<RunSummary[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("sourcing_runs")
    .select(RUN_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(100)
    .overrideTypes<RunRow[], { merge: false }>();
  if (error) throw new Error("Could not load sourcing runs");
  return data.map(toSummary);
}

export async function getRun(id: string): Promise<RunDetail | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("sourcing_runs")
    .select(RUN_COLUMNS)
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<RunRow | null, { merge: false }>();
  if (error) throw new Error("Could not load the sourcing run");
  if (!data) return null;
  const { data: results } = await supabase
    .from("sourcing_results")
    .select("id, row_number, result_status, reason, candidate_id, candidates(full_name)")
    .eq("sourcing_run_id", id)
    .order("row_number", { ascending: true })
    .limit(1000);
  const c = config(data.query_config);
  const errors = Array.isArray(data.errors)
    ? data.errors.flatMap((e) => {
        const o = config(e);
        const message = str(o.message);
        return message ? [{ row: typeof o.row === "number" ? o.row : undefined, message }] : [];
      })
    : [];
  return {
    ...toSummary(data),
    note: str(c.note),
    columns: Array.isArray(c.columns)
      ? c.columns.filter((x): x is string => typeof x === "string")
      : [],
    rows: typeof c.rows === "number" ? c.rows : null,
    errors,
    results: (results ?? []).map((r) => ({
      id: r.id,
      rowNumber: r.row_number,
      status: r.result_status as ResultStatus,
      reason: r.reason,
      candidateId: r.candidate_id,
      candidateName: r.candidates?.full_name ?? null,
    })),
  };
}

/** Vacancies a recruiter can import candidates for (not closed). */
export async function listImportableJobs(): Promise<
  { id: string; title: string; status: JobStatus }[]
> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("jobs")
    .select("id, title, status")
    .neq("status", "closed")
    .order("title");
  return data ?? [];
}
