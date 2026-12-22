"use server";

import { AI_QUOTA_MESSAGE, withinAiQuota } from "@/lib/ai/quota.server";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { databaseErrorMessage, type ActionResult } from "@/lib/actions";
import { buildJobAnalysisInput } from "@/lib/ai/inputs";
import {
  sourcingTermsOf,
  verifiedJobAnalysisSchema,
  verifyJobAnalysis,
} from "@/lib/ai/job-analysis";
import { PROMPT_VERSIONS } from "@/lib/ai/prompts";
import { getAiProvider } from "@/lib/ai/provider.server";
import { SCHEMA_VERSIONS } from "@/lib/ai/schemas";
import { checkPermission } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/format";
import { createSupabaseAdminClient } from "@/lib/supabase/admin.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";
import type { Json } from "@/types/database";

import { MIN_DESCRIPTION_FOR_ANALYSIS, jobAnalysisHash, loadJobForAi } from "./queries.server";

const NOT_ALLOWED = "You are not allowed to analyse vacancies.";

/**
 * Runs Job Intelligence on a vacancy. Access is checked with the recruiter's
 * own client (RLS); only the assessment itself is written with the server
 * client, because the database reserves AI output for the server. Nothing is
 * applied to the vacancy here.
 */
export async function analyzeJobWithAi(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const jobId = uuidSchema.safeParse(formData.get("jobId"));
  if (!jobId.success) return { ok: false, error: "Unknown vacancy." };
  const check = await checkPermission("jobs:write");
  if (!check.ok) return { ok: false, error: NOT_ALLOWED };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Authentication is not configured." };

  const job = await loadJobForAi(supabase, jobId.data);
  if (!job || job.organizationId !== check.profile.organizationId) {
    return { ok: false, error: "Vacancy not found." };
  }
  const description = job.description?.trim() ?? "";
  if (description.length < MIN_DESCRIPTION_FOR_ANALYSIS) {
    return {
      ok: false,
      error: `Add a vacancy description of at least ${MIN_DESCRIPTION_FOR_ANALYSIS} characters first; the analysis only uses what the text says.`,
    };
  }

  const provider = getAiProvider();
  const admin = createSupabaseAdminClient();
  if (!provider || !admin) {
    return { ok: false, error: "AI analysis is not configured on this server." };
  }
  if (!(await withinAiQuota(admin, check.profile.id))) return { ok: false, error: AI_QUOTA_MESSAGE };

  const result = await provider.analyzeJob(buildJobAnalysisInput(job));
  if (!result.ok) return { ok: false, error: result.error };
  const verified = verifyJobAnalysis(result.output, description);

  const { error } = await admin.from("ai_assessments").insert({
    organization_id: job.organizationId,
    entity_type: "job",
    entity_id: job.id,
    assessment_type: "job_analysis",
    model: result.model,
    prompt_version: PROMPT_VERSIONS.jobAnalysis,
    schema_version: SCHEMA_VERSIONS.jobAnalysis,
    input_hash: jobAnalysisHash(job),
    output: verified as unknown as NonNullable<Json>,
    created_by: check.profile.id,
  });
  if (error) return { ok: false, error: "The analysis could not be stored." };

  revalidatePath(`/jobs/${job.id}`);
  const supported = verified.requirements.filter((r) => r.supported).length;
  return {
    ok: true,
    message: `Analysis ready: ${verified.requirements.length} proposed requirements (${supported} with a quote from the vacancy). Nothing is applied until you approve it below.`,
  };
}

const applySchema = z.object({
  jobId: uuidSchema,
  assessmentId: uuidSchema,
  requirements: z.array(z.coerce.number().int().min(0).max(99)).max(100),
  keywords: z.array(z.string().max(200)).max(100),
});

/**
 * Applies the proposals a recruiter selected: requirements are added to the
 * vacancy (with the AI evidence in their notes) and the selected terms become
 * the approved sourcing keywords. Everything is written with the recruiter's
 * own client, so RLS and the approval stamp apply.
 */
export async function applyJobAnalysis(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = applySchema.safeParse({
    jobId: formData.get("jobId"),
    assessmentId: formData.get("assessmentId"),
    requirements: formData.getAll("requirement"),
    keywords: formData.getAll("keyword"),
  });
  if (!parsed.success) return { ok: false, error: "The selection is not valid." };
  const check = await checkPermission("jobs:write");
  if (!check.ok) return { ok: false, error: NOT_ALLOWED };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Authentication is not configured." };
  const { jobId, assessmentId } = parsed.data;

  const [{ data: assessment }, { data: job }] = await Promise.all([
    supabase
      .from("ai_assessments")
      .select(
        "id, entity_id, entity_type, assessment_type, output, model, prompt_version, created_at",
      )
      .eq("id", assessmentId)
      .maybeSingle(),
    supabase
      .from("jobs")
      .select("id, sourcing_keywords, job_requirements(criterion, sort_order)")
      .eq("id", jobId)
      .maybeSingle(),
  ]);
  if (
    !assessment ||
    !job ||
    assessment.entity_type !== "job" ||
    assessment.entity_id !== jobId ||
    assessment.assessment_type !== "job_analysis"
  ) {
    return { ok: false, error: "Analysis not found." };
  }
  const analysis = verifiedJobAnalysisSchema.safeParse(assessment.output);
  if (!analysis.success) return { ok: false, error: "This analysis can no longer be read." };

  // Requirements: only proposals from this analysis, never duplicates.
  const existing = new Set(job.job_requirements.map((r) => r.criterion.trim().toLowerCase()));
  const approver = check.profile.fullName ?? check.profile.email;
  const nextOrder = job.job_requirements.reduce((max, r) => Math.max(max, r.sort_order + 1), 0);
  const rows = [...new Set(parsed.data.requirements)]
    .map((i) => analysis.data.requirements[i])
    .filter((r) => r !== undefined && !existing.has(r.criterion.toLowerCase()))
    .map((r, i) => ({
      job_id: jobId,
      criterion: r.criterion,
      requirement_type: r.type,
      sort_order: nextOrder + i,
      evidence_notes: [
        `Proposed by AI analysis of ${formatDate(assessment.created_at)} (${assessment.model}, ${assessment.prompt_version}); approved by ${approver}.`,
        r.supported
          ? `Vacancy text: "${r.evidence.slice(0, 400)}"`
          : "The quoted evidence was not found in the vacancy text.",
      ].join(" "),
    }));

  // Keywords: the selection replaces this analysis's terms; terms that came
  // from elsewhere stay.
  const offered = sourcingTermsOf(analysis.data);
  const offeredKeys = new Set(offered.map((t) => t.toLowerCase()));
  const selectedKeys = new Set(parsed.data.keywords.map((t) => t.toLowerCase()));
  const keywords = [
    ...job.sourcing_keywords.filter((t) => !offeredKeys.has(t.toLowerCase())),
    ...offered.filter((t) => selectedKeys.has(t.toLowerCase())),
  ].slice(0, 60);
  const keywordsChanged =
    keywords.length !== job.sourcing_keywords.length ||
    keywords.some((t, i) => t !== job.sourcing_keywords[i]);

  if (!rows.length && !keywordsChanged) {
    return { ok: false, error: "Nothing new is selected." };
  }
  if (rows.length) {
    const { error } = await supabase.from("job_requirements").insert(rows);
    if (error) {
      return {
        ok: false,
        error: databaseErrorMessage(error.code, "The requirements could not be added."),
      };
    }
  }
  if (keywordsChanged) {
    const { error } = await supabase
      .from("jobs")
      .update({ sourcing_keywords: keywords })
      .eq("id", jobId);
    if (error) {
      return {
        ok: false,
        error: databaseErrorMessage(error.code, "The sourcing keywords could not be saved."),
      };
    }
  }

  revalidatePath(`/jobs/${jobId}`);
  const parts = [
    rows.length ? `${rows.length} requirement${rows.length === 1 ? "" : "s"} added` : null,
    keywordsChanged
      ? `${keywords.length} sourcing keyword${keywords.length === 1 ? "" : "s"} approved`
      : null,
  ].filter(Boolean);
  return { ok: true, message: `${parts.join(" and ")}.` };
}
