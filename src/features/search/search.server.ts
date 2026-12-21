import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { orIlike } from "@/lib/supabase/filters";
import type { ActivityType } from "@/lib/validation/crm";
import type { JobStatus } from "@/lib/validation/job";

export interface SearchResults {
  candidates: { id: string; fullName: string; detail: string | null }[];
  jobs: { id: string; title: string; status: JobStatus; detail: string | null }[];
  activities: {
    id: string;
    candidateId: string;
    candidateName: string;
    type: ActivityType;
    notes: string;
    occurredAt: string;
  }[];
}

const EMPTY: SearchResults = { candidates: [], jobs: [], activities: [] };
const LIMIT = 20;

/** Organization-wide search over candidates, vacancies and activity notes (RLS scoped). */
export async function searchEverything(term: string): Promise<SearchResults> {
  const q = term.trim().slice(0, 100);
  if (q.length < 2) return EMPTY;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return EMPTY;

  const [candidates, jobs, activities] = await Promise.all([
    supabase
      .from("candidates")
      .select("id, full_name, headline, current_company")
      .or(orIlike(["full_name", "current_company", "headline", "email"], q))
      .order("full_name")
      .limit(LIMIT),
    supabase
      .from("jobs")
      .select("id, title, status, location, department")
      .or(orIlike(["title", "location", "department"], q))
      .order("created_at", { ascending: false })
      .limit(LIMIT),
    supabase
      .from("activities")
      .select("id, candidate_id, activity_type, notes, occurred_at, candidates(full_name)")
      .or(orIlike(["notes"], q))
      .order("occurred_at", { ascending: false })
      .limit(LIMIT),
  ]);

  return {
    candidates: (candidates.data ?? []).map((c) => ({
      id: c.id,
      fullName: c.full_name,
      detail: [c.headline, c.current_company].filter(Boolean).join(" · ") || null,
    })),
    jobs: (jobs.data ?? []).map((j) => ({
      id: j.id,
      title: j.title,
      status: j.status,
      detail: [j.department, j.location].filter(Boolean).join(" · ") || null,
    })),
    activities: (activities.data ?? []).map((a) => ({
      id: a.id,
      candidateId: a.candidate_id,
      candidateName: a.candidates?.full_name ?? "Candidate",
      type: a.activity_type as ActivityType,
      notes: a.notes ?? "",
      occurredAt: a.occurred_at,
    })),
  };
}
