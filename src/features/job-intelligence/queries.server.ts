import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { buildJobAnalysisInput, inputHash, type JobForAi } from "@/lib/ai/inputs";
import { verifiedJobAnalysisSchema, type VerifiedJobAnalysis } from "@/lib/ai/job-analysis";
import { PROMPT_VERSIONS } from "@/lib/ai/prompts";
import { getAiProvider } from "@/lib/ai/provider.server";
import { SCHEMA_VERSIONS } from "@/lib/ai/schemas";
import { createSupabaseAdminClient } from "@/lib/supabase/admin.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Language, Region } from "@/lib/validation/common";
import type { FunctionGroup } from "@/lib/validation/job";
import type { Database } from "@/types/database";

/** A vacancy needs at least this much description text before AI can analyse it. */
export const MIN_DESCRIPTION_FOR_ANALYSIS = 80;

export interface LoadedJobForAi extends JobForAi {
  id: string;
  organizationId: string;
}

/** Loads a vacancy with the caller's own client, so RLS decides whether it is visible. */
export async function loadJobForAi(
  supabase: SupabaseClient<Database>,
  jobId: string,
): Promise<LoadedJobForAi | null> {
  const { data } = await supabase
    .from("jobs")
    .select(
      "id, organization_id, title, function_group, department, region, location, languages, description, job_requirements(id, criterion, requirement_type, sort_order)",
    )
    .eq("id", jobId)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    organizationId: data.organization_id,
    title: data.title,
    functionGroup: data.function_group as FunctionGroup,
    department: data.department,
    region: data.region as Region | null,
    location: data.location,
    languages: data.languages as Language[],
    description: data.description,
    requirements: [...data.job_requirements]
      .sort((a, b) => a.sort_order - b.sort_order || a.criterion.localeCompare(b.criterion))
      .map((r) => ({ id: r.id, criterion: r.criterion, type: r.requirement_type })),
  };
}

export function jobAnalysisHash(job: JobForAi): string {
  return inputHash({
    input: buildJobAnalysisInput(job),
    promptVersion: PROMPT_VERSIONS.jobAnalysis,
    schemaVersion: SCHEMA_VERSIONS.jobAnalysis,
  });
}

/** Whether AI analysis can run here: a provider and the server-only write client. */
export function isAiAvailable(): boolean {
  return getAiProvider() !== null && createSupabaseAdminClient() !== null;
}

export interface StoredJobAnalysis {
  id: string;
  analysis: VerifiedJobAnalysis;
  model: string;
  promptVersion: string;
  schemaVersion: string;
  createdAt: string;
  createdByName: string | null;
  /** False when the vacancy, prompt or schema changed since the analysis. */
  current: boolean;
}

export async function getLatestJobAnalysis(jobId: string): Promise<StoredJobAnalysis | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const job = await loadJobForAi(supabase, jobId);
  if (!job) return null;
  const { data } = await supabase
    .from("ai_assessments")
    .select(
      "id, output, model, prompt_version, schema_version, input_hash, created_at, author:profiles!ai_assessments_created_by_fkey(full_name, email)",
    )
    .eq("entity_type", "job")
    .eq("entity_id", jobId)
    .eq("assessment_type", "job_analysis")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const parsed = verifiedJobAnalysisSchema.safeParse(data.output);
  if (!parsed.success) return null;
  return {
    id: data.id,
    analysis: parsed.data,
    model: data.model,
    promptVersion: data.prompt_version,
    schemaVersion: data.schema_version,
    createdAt: data.created_at,
    createdByName: data.author ? (data.author.full_name ?? data.author.email) : null,
    current: data.input_hash === jobAnalysisHash(job),
  };
}
