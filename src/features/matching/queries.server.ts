import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { loadJobForAi, type LoadedJobForAi } from "@/features/job-intelligence/queries.server";
import { buildMatchInput, inputHash, type CandidateForAi } from "@/lib/ai/inputs";
import { storedMatchAssessmentSchema, type StoredMatchAssessment } from "@/lib/ai/matching";
import { PROMPT_VERSIONS } from "@/lib/ai/prompts";
import { SCHEMA_VERSIONS } from "@/lib/ai/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Language, Region } from "@/lib/validation/common";
import type { JobStatus } from "@/lib/validation/job";
import type { PipelineStage } from "@/lib/validation/pipeline";
import type { Database } from "@/types/database";

type Client = SupabaseClient<Database>;

/** Professional profile data only; name and contact details are never loaded here. */
export async function loadCandidateForAi(
  supabase: Client,
  candidateId: string,
): Promise<CandidateForAi | null> {
  const { data } = await supabase
    .from("candidates")
    .select(
      "headline, current_company, location, region, languages, profile_summary, candidate_experience(title, employer, start_date, end_date), candidate_education(qualification, field, institution, end_date), candidate_skills(skill, evidence)",
    )
    .eq("id", candidateId)
    .maybeSingle();
  if (!data) return null;
  const byDateDesc = <T extends { start_date?: string | null; end_date: string | null }>(
    a: T,
    b: T,
  ) =>
    (b.end_date ?? "9999").localeCompare(a.end_date ?? "9999") ||
    (b.start_date ?? "").localeCompare(a.start_date ?? "");
  return {
    headline: data.headline,
    currentCompany: data.current_company,
    location: data.location,
    region: data.region as Region | null,
    languages: data.languages as Language[],
    profileSummary: data.profile_summary,
    experience: [...data.candidate_experience].sort(byDateDesc).map((e) => ({
      title: e.title,
      employer: e.employer,
      startDate: e.start_date,
      endDate: e.end_date,
    })),
    education: [...data.candidate_education].sort(byDateDesc).map((e) => ({
      qualification: e.qualification,
      field: e.field,
      institution: e.institution,
    })),
    skills: [...data.candidate_skills]
      .sort((a, b) => a.skill.localeCompare(b.skill))
      .map((s) => ({ skill: s.skill, evidence: s.evidence })),
  };
}

export function matchInputHash(input: string): string {
  return inputHash({
    input,
    promptVersion: PROMPT_VERSIONS.matchAssessment,
    schemaVersion: SCHEMA_VERSIONS.matchAssessment,
  });
}

export interface MatchForAi {
  id: string;
  organizationId: string;
  candidateId: string;
  candidateName: string;
  stage: PipelineStage;
  job: LoadedJobForAi;
  candidate: CandidateForAi;
  input: string;
}

/** Loads everything an assessment needs with the caller's client (RLS applies). */
export async function loadMatchForAi(
  supabase: Client,
  matchId: string,
): Promise<MatchForAi | null> {
  const { data: match } = await supabase
    .from("job_matches")
    .select("id, organization_id, job_id, candidate_id, stage, candidates(full_name)")
    .eq("id", matchId)
    .maybeSingle();
  if (!match) return null;
  const [job, candidate] = await Promise.all([
    loadJobForAi(supabase, match.job_id),
    loadCandidateForAi(supabase, match.candidate_id),
  ]);
  if (!job || !candidate) return null;
  return {
    id: match.id,
    organizationId: match.organization_id,
    candidateId: match.candidate_id,
    candidateName: match.candidates?.full_name ?? "Candidate",
    stage: match.stage,
    job,
    candidate,
    input: buildMatchInput(job, candidate),
  };
}

export interface AssessmentRecord {
  id: string;
  output: StoredMatchAssessment;
  model: string;
  promptVersion: string;
  schemaVersion: string;
  createdAt: string;
  createdByName: string | null;
  inputHash: string | null;
}

export interface MatchDetail {
  match: MatchForAi;
  jobStatus: JobStatus;
  reviewedAt: string | null;
  reviewedByName: string | null;
  assessments: AssessmentRecord[];
  currentHash: string;
}

export async function getMatchDetail(matchId: string): Promise<MatchDetail | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const match = await loadMatchForAi(supabase, matchId);
  if (!match) return null;
  const [{ data: meta }, { data: rows }] = await Promise.all([
    supabase
      .from("job_matches")
      .select(
        "reviewed_at, reviewer:profiles!job_matches_reviewed_by_fkey(full_name, email), jobs(status)",
      )
      .eq("id", matchId)
      .maybeSingle(),
    supabase
      .from("ai_assessments")
      .select(
        "id, output, model, prompt_version, schema_version, input_hash, created_at, author:profiles!ai_assessments_created_by_fkey(full_name, email)",
      )
      .eq("entity_type", "job_match")
      .eq("entity_id", matchId)
      .eq("assessment_type", "match_assessment")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  const assessments: AssessmentRecord[] = [];
  for (const row of rows ?? []) {
    const parsed = storedMatchAssessmentSchema.safeParse(row.output);
    if (!parsed.success) continue;
    assessments.push({
      id: row.id,
      output: parsed.data,
      model: row.model,
      promptVersion: row.prompt_version,
      schemaVersion: row.schema_version,
      createdAt: row.created_at,
      createdByName: row.author ? (row.author.full_name ?? row.author.email) : null,
      inputHash: row.input_hash,
    });
  }
  return {
    match,
    jobStatus: meta?.jobs?.status ?? "open",
    reviewedAt: meta?.reviewed_at ?? null,
    reviewedByName: meta?.reviewer ? (meta.reviewer.full_name ?? meta.reviewer.email) : null,
    assessments,
    currentHash: matchInputHash(match.input),
  };
}

export interface MatchingRow {
  matchId: string;
  candidateId: string;
  candidateName: string;
  headline: string | null;
  stage: PipelineStage;
  score: number | null;
  assessedAt: string | null;
}

export interface MatchingJob {
  id: string;
  title: string;
  status: JobStatus;
  requirementCount: number;
  scored: MatchingRow[];
  insufficient: MatchingRow[];
  notAssessed: MatchingRow[];
}

/** Open and paused vacancies with their candidates, highest score first. */
export async function listMatchingOverview(): Promise<MatchingJob[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data: jobs, error } = await supabase
    .from("jobs")
    .select(
      "id, title, status, job_requirements(count), job_matches(id, candidate_id, stage, score, candidates(full_name, headline))",
    )
    .in("status", ["open", "paused"])
    .order("updated_at", { ascending: false })
    .limit(50);
  if (error) throw new Error("Could not load matching overview");
  const matchIds = (jobs ?? []).flatMap((j) => j.job_matches.map((m) => m.id));
  const latest = new Map<string, string>();
  if (matchIds.length) {
    const { data: assessed } = await supabase
      .from("ai_assessments")
      .select("entity_id, created_at")
      .eq("entity_type", "job_match")
      .eq("assessment_type", "match_assessment")
      .in("entity_id", matchIds)
      .order("created_at", { ascending: false });
    for (const a of assessed ?? [])
      if (!latest.has(a.entity_id)) latest.set(a.entity_id, a.created_at);
  }
  return (jobs ?? []).map((j) => {
    const rows: MatchingRow[] = j.job_matches.map((m) => ({
      matchId: m.id,
      candidateId: m.candidate_id,
      candidateName: m.candidates?.full_name ?? "Candidate",
      headline: m.candidates?.headline ?? null,
      stage: m.stage,
      score: m.score === null ? null : Number(m.score),
      assessedAt: latest.get(m.id) ?? null,
    }));
    return {
      id: j.id,
      title: j.title,
      status: j.status,
      requirementCount: j.job_requirements[0]?.count ?? 0,
      scored: rows
        .filter((r) => r.assessedAt && r.score !== null)
        .sort((a, b) => (b.score ?? 0) - (a.score ?? 0)),
      insufficient: rows.filter((r) => r.assessedAt && r.score === null),
      notAssessed: rows.filter((r) => !r.assessedAt),
    };
  });
}
