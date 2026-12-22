import "server-only";

import type { FunctionGroup, JobStatus, RequirementType } from "@/lib/validation/job";
import type { Language, Region } from "@/lib/validation/common";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface JobListItem {
  id: string;
  title: string;
  functionGroup: FunctionGroup;
  region: Region | null;
  location: string | null;
  status: JobStatus;
  ownerName: string | null;
  candidateCount: number;
  updatedAt: string;
}

export interface JobRequirement {
  id: string;
  criterion: string;
  requirementType: RequirementType;
  weight: number | null;
}

export interface JobDetail extends JobListItem {
  department: string | null;
  description: string | null;
  languages: Language[];
  ownerId: string | null;
  createdAt: string;
  requirements: JobRequirement[];
  sourcingKeywords: string[];
  sourcingApprovedAt: string | null;
  sourcingApprovedBy: string | null;
}

const LIST_COLUMNS =
  "id, title, function_group, region, location, status, updated_at, owner:profiles!jobs_owner_id_fkey(full_name, email), job_matches(count)";

type ListRow = {
  id: string;
  title: string;
  function_group: string;
  region: string | null;
  location: string | null;
  status: JobStatus;
  updated_at: string;
  owner: { full_name: string | null; email: string } | null;
  job_matches: { count: number }[];
};

function toListItem(row: ListRow): JobListItem {
  return {
    id: row.id,
    title: row.title,
    functionGroup: row.function_group as FunctionGroup,
    region: row.region as Region | null,
    location: row.location,
    status: row.status,
    ownerName: row.owner ? (row.owner.full_name ?? row.owner.email) : null,
    candidateCount: row.job_matches[0]?.count ?? 0,
    updatedAt: row.updated_at,
  };
}

/** Escapes % and _ so user input is matched literally in ilike patterns. */
export function likePattern(value: string): string {
  return `%${value.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export async function listJobs(
  filters: { status?: JobStatus; q?: string } = {},
): Promise<JobListItem[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  let query = supabase
    .from("jobs")
    .select(LIST_COLUMNS)
    .order("updated_at", { ascending: false })
    .limit(200);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.q) query = query.ilike("title", likePattern(filters.q));
  const { data, error } = await query.overrideTypes<ListRow[], { merge: false }>();
  if (error) throw new Error("Could not load vacancies");
  return data.map(toListItem);
}

export async function getJob(id: string): Promise<JobDetail | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("jobs")
    .select(
      `${LIST_COLUMNS}, department, description, languages, owner_id, created_at, sourcing_keywords, sourcing_profile_approved_at, approver:profiles!jobs_sourcing_profile_approved_by_fkey(full_name, email), job_requirements(id, criterion, requirement_type, weight, sort_order)`,
    )
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<
      | (ListRow & {
          department: string | null;
          description: string | null;
          languages: string[];
          owner_id: string | null;
          created_at: string;
          sourcing_keywords: string[];
          sourcing_profile_approved_at: string | null;
          approver: { full_name: string | null; email: string } | null;
          job_requirements: {
            id: string;
            criterion: string;
            requirement_type: RequirementType;
            weight: number | null;
            sort_order: number;
          }[];
        })
      | null,
      { merge: false }
    >();
  if (error) throw new Error("Could not load the vacancy");
  if (!data) return null;
  return {
    ...toListItem(data),
    department: data.department,
    description: data.description,
    languages: data.languages as Language[],
    ownerId: data.owner_id,
    createdAt: data.created_at,
    sourcingKeywords: data.sourcing_keywords,
    sourcingApprovedAt: data.sourcing_profile_approved_at,
    sourcingApprovedBy: data.approver ? (data.approver.full_name ?? data.approver.email) : null,
    requirements: [...data.job_requirements]
      .sort((a, b) => a.sort_order - b.sort_order || a.criterion.localeCompare(b.criterion))
      .map((r) => ({
        id: r.id,
        criterion: r.criterion,
        requirementType: r.requirement_type,
        weight: r.weight,
      })),
  };
}

/** Active members who can own a vacancy (for the owner select). */
export async function listAssignableMembers(): Promise<{ id: string; name: string }[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, role")
    .eq("is_active", true)
    .in("role", ["admin", "recruiter"])
    .order("full_name");
  return (data ?? []).map((p) => ({ id: p.id, name: p.full_name ?? p.email }));
}
