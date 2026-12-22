import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { orIlike } from "@/lib/supabase/filters";
import { accentInsensitiveNamePattern, duplicateKey } from "@/lib/validation/candidate";
import type { Language, Region } from "@/lib/validation/common";

export interface RetentionInfo {
  lastContactAt: string | null;
  expiresAt: string | null;
  expired: boolean;
}

export interface CandidateListItem {
  id: string;
  fullName: string;
  headline: string | null;
  currentCompany: string | null;
  region: Region | null;
  jobCount: number;
  retention: RetentionInfo;
}

export interface CandidateSource {
  id: string;
  provider: string;
  sourceReference: string;
  sourceUrl: string | null;
  collectedAt: string;
  lastCheckedAt: string | null;
}

export interface CandidateDetail {
  id: string;
  fullName: string;
  headline: string | null;
  currentCompany: string | null;
  location: string | null;
  region: Region | null;
  email: string | null;
  phone: string | null;
  languages: Language[];
  profileUrl: string | null;
  profileSummary: string | null;
  createdAt: string;
  updatedAt: string;
  sources: CandidateSource[];
  experience: {
    id: string;
    employer: string | null;
    title: string | null;
    startDate: string | null;
    endDate: string | null;
    sourceId: string | null;
  }[];
  education: {
    id: string;
    institution: string | null;
    qualification: string | null;
    field: string | null;
    startDate: string | null;
    endDate: string | null;
    sourceId: string | null;
  }[];
  skills: {
    id: string;
    skill: string;
    evidence: string | null;
    verificationState: "unverified" | "source_verified" | "recruiter_verified";
    sourceId: string | null;
  }[];
  retention: RetentionInfo;
}

const NO_RETENTION: RetentionInfo = { lastContactAt: null, expiresAt: null, expired: false };

async function retentionFor(ids: string[]): Promise<Map<string, RetentionInfo>> {
  const map = new Map<string, RetentionInfo>();
  if (ids.length === 0) return map;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return map;
  const { data } = await supabase
    .from("candidate_retention")
    .select("candidate_id, last_contact_at, retention_expires_at, retention_expired")
    .in("candidate_id", ids);
  for (const row of data ?? []) {
    if (!row.candidate_id) continue;
    map.set(row.candidate_id, {
      lastContactAt: row.last_contact_at,
      expiresAt: row.retention_expires_at,
      expired: Boolean(row.retention_expired),
    });
  }
  return map;
}

export async function listCandidates(
  filters: { q?: string; region?: Region; expiredOnly?: boolean } = {},
): Promise<CandidateListItem[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  let query = supabase
    .from("candidates")
    .select("id, full_name, headline, current_company, region, job_matches(count)")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (filters.q)
    query = query.or(orIlike(["full_name", "headline", "current_company", "email"], filters.q));
  if (filters.region) query = query.eq("region", filters.region);
  if (filters.expiredOnly) {
    const { data: expired } = await supabase
      .from("candidate_retention")
      .select("candidate_id")
      .eq("retention_expired", true);
    const ids = (expired ?? [])
      .map((r) => r.candidate_id)
      .filter((id): id is string => Boolean(id));
    if (ids.length === 0) return [];
    query = query.in("id", ids);
  }

  const { data, error } = await query;
  if (error) throw new Error("Could not load candidates");
  const retention = await retentionFor(data.map((c) => c.id));
  return data.map((c) => ({
    id: c.id,
    fullName: c.full_name,
    headline: c.headline,
    currentCompany: c.current_company,
    region: c.region as Region | null,
    jobCount: (c.job_matches as unknown as { count: number }[])[0]?.count ?? 0,
    retention: retention.get(c.id) ?? NO_RETENTION,
  }));
}

export async function getCandidate(id: string): Promise<CandidateDetail | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data: c, error } = await supabase
    .from("candidates")
    .select(
      `id, full_name, headline, current_company, location, region, email, phone, languages, profile_url, profile_summary, created_at, updated_at,
       candidate_sources(id, provider, source_reference, source_url, collected_at, last_checked_at),
       candidate_experience(id, employer, title, start_date, end_date, source_id),
       candidate_education(id, institution, qualification, field, start_date, end_date, source_id),
       candidate_skills(id, skill, evidence, verification_state, source_id)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Could not load the candidate");
  if (!c) return null;
  const retention = await retentionFor([c.id]);

  const byStartDesc = <T extends { start_date: string | null }>(a: T, b: T) =>
    (b.start_date ?? "").localeCompare(a.start_date ?? "");

  return {
    id: c.id,
    fullName: c.full_name,
    headline: c.headline,
    currentCompany: c.current_company,
    location: c.location,
    region: c.region as Region | null,
    email: c.email,
    phone: c.phone,
    languages: c.languages as Language[],
    profileUrl: c.profile_url,
    profileSummary: c.profile_summary,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
    sources: c.candidate_sources
      .map((s) => ({
        id: s.id,
        provider: s.provider,
        sourceReference: s.source_reference,
        sourceUrl: s.source_url,
        collectedAt: s.collected_at,
        lastCheckedAt: s.last_checked_at,
      }))
      .sort((a, b) => b.collectedAt.localeCompare(a.collectedAt)),
    experience: [...c.candidate_experience].sort(byStartDesc).map((e) => ({
      id: e.id,
      employer: e.employer,
      title: e.title,
      startDate: e.start_date,
      endDate: e.end_date,
      sourceId: e.source_id,
    })),
    education: [...c.candidate_education].sort(byStartDesc).map((e) => ({
      id: e.id,
      institution: e.institution,
      qualification: e.qualification,
      field: e.field,
      startDate: e.start_date,
      endDate: e.end_date,
      sourceId: e.source_id,
    })),
    skills: [...c.candidate_skills]
      .sort((a, b) => a.skill.localeCompare(b.skill))
      .map((s) => ({
        id: s.id,
        skill: s.skill,
        evidence: s.evidence,
        verificationState: s.verification_state,
        sourceId: s.source_id,
      })),
    retention: retention.get(c.id) ?? NO_RETENTION,
  };
}

/** Existing candidates with the same e-mail, or the same name at the same company (soft warning). */
export async function findPossibleDuplicates(input: {
  email?: string;
  fullName: string;
  currentCompany?: string;
  excludeId?: string;
}): Promise<{
  byEmail: { id: string; fullName: string } | null;
  byName: { id: string; fullName: string }[];
}> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { byEmail: null, byName: [] };

  let byEmail: { id: string; fullName: string } | null = null;
  if (input.email) {
    const { data } = await supabase
      .from("candidates")
      .select("id, full_name")
      .eq("email", input.email)
      .maybeSingle();
    if (data && data.id !== input.excludeId) byEmail = { id: data.id, fullName: data.full_name };
  }

  const { data: sameName } = await supabase
    .from("candidates")
    .select("id, full_name, current_company")
    .ilike("full_name", accentInsensitiveNamePattern(input.fullName))
    .limit(50);
  const key = duplicateKey(input.fullName, input.currentCompany);
  const byName = (sameName ?? [])
    .filter((c) => c.id !== input.excludeId && duplicateKey(c.full_name, c.current_company) === key)
    .map((c) => ({ id: c.id, fullName: c.full_name }));
  return { byEmail, byName };
}
