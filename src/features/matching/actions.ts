"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/actions";
import { candidateFacts } from "@/lib/ai/inputs";
import {
  SCORE_VERSION,
  computeMatchScore,
  sensitiveTermsIn,
  verifyMatch,
  type StoredMatchAssessment,
} from "@/lib/ai/matching";
import { PROMPT_VERSIONS } from "@/lib/ai/prompts";
import { getAiProvider } from "@/lib/ai/provider.server";
import { SCHEMA_VERSIONS } from "@/lib/ai/schemas";
import { checkPermission } from "@/lib/auth/session.server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";
import type { Json } from "@/types/database";

import { loadMatchForAi, matchInputHash } from "./queries.server";

/**
 * Runs an AI match assessment for one candidate–vacancy match, on a
 * recruiter's request. Access is checked with the recruiter's own client
 * (RLS). The assessment and the score are written with the server client,
 * because the database reserves them for the server. The pipeline stage is
 * never touched: the score is a support signal, not a decision.
 */
export async function runMatchAssessment(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const matchId = uuidSchema.safeParse(formData.get("matchId"));
  if (!matchId.success) return { ok: false, error: "Unknown match." };
  const check = await checkPermission("pipeline:update");
  if (!check.ok) return { ok: false, error: "You are not allowed to assess matches." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Authentication is not configured." };

  const match = await loadMatchForAi(supabase, matchId.data);
  if (!match || match.organizationId !== check.profile.organizationId) {
    return { ok: false, error: "Match not found." };
  }
  if (match.job.requirements.length === 0) {
    return {
      ok: false,
      error: "Add at least one approved requirement to the vacancy first.",
    };
  }
  const provider = getAiProvider();
  const admin = createSupabaseAdminClient();
  if (!provider || !admin)
    return { ok: false, error: "AI matching is not configured on this server." };

  const result = await provider.assessMatch(match.input);
  if (!result.ok) return { ok: false, error: result.error };

  const verified = verifyMatch(
    result.output,
    candidateFacts(match.candidate),
    match.job.requirements.map((r) => r.id),
  );
  const sensitive = sensitiveTermsIn(verified);
  if (sensitive.length) {
    return {
      ok: false,
      error:
        "The AI answer referred to protected characteristics, so it was discarded and nothing was stored. Please report this to an administrator.",
    };
  }
  const score = computeMatchScore(verified);
  const output: StoredMatchAssessment = {
    ...verified,
    score,
    requirementTexts: match.job.requirements.map((r) => ({
      id: r.id,
      criterion: r.criterion,
      type: r.type,
    })),
  };

  const { error: insertError } = await admin.from("ai_assessments").insert({
    organization_id: match.organizationId,
    entity_type: "job_match",
    entity_id: match.id,
    assessment_type: "match_assessment",
    model: result.model,
    prompt_version: PROMPT_VERSIONS.matchAssessment,
    schema_version: SCHEMA_VERSIONS.matchAssessment,
    input_hash: matchInputHash(match.input),
    output: output as unknown as NonNullable<Json>,
    created_by: check.profile.id,
  });
  if (insertError) return { ok: false, error: "The assessment could not be stored." };

  const { error: updateError } = await admin
    .from("job_matches")
    .update({
      score: score.score,
      score_version: SCORE_VERSION,
      explanation: verified.explanation.slice(0, 4000),
    })
    .eq("id", match.id)
    .eq("organization_id", match.organizationId);
  if (updateError) return { ok: false, error: "The score could not be saved." };

  revalidatePath(`/matching/${match.id}`);
  revalidatePath("/matching");
  return {
    ok: true,
    message:
      score.score === null
        ? "Assessment stored. There is not enough evidence in the profile for a score."
        : `Assessment stored: score ${score.score} (${score.confidence} confidence). Review the evidence before acting on it.`,
  };
}
