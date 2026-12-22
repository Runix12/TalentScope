import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { candidateFacts } from "@/lib/ai/inputs";
import {
  SCORE_VERSION,
  computeMatchScore,
  sensitiveTermsIn,
  verifyMatch,
  type MatchScore,
  type StoredMatchAssessment,
} from "@/lib/ai/matching";
import { PROMPT_VERSIONS } from "@/lib/ai/prompts";
import type { AiProvider } from "@/lib/ai/provider.server";
import { SCHEMA_VERSIONS } from "@/lib/ai/schemas";
import type { Database, Json } from "@/types/database";

import { matchInputHash, type MatchForAi } from "./queries.server";

export type AssessOutcome =
  | { ok: true; score: MatchScore }
  | {
      ok: false;
      reason: "no_requirements" | "ai_error" | "sensitive" | "store_failed";
      error: string;
    };

/**
 * The shared core of a match assessment, used by the recruiter action and the
 * weekly automation. The caller loads the match (and checks access); this
 * calls the AI, verifies every quote against the profile, refuses answers that
 * mention protected characteristics, and stores the assessment and the score
 * with the server client. The pipeline stage is never changed.
 */
export async function assessMatch(
  admin: SupabaseClient<Database>,
  provider: AiProvider,
  match: MatchForAi,
  requestedBy: string | null,
): Promise<AssessOutcome> {
  if (match.job.requirements.length === 0) {
    return {
      ok: false,
      reason: "no_requirements",
      error: "Add at least one approved requirement to the vacancy first.",
    };
  }
  const result = await provider.assessMatch(match.input);
  if (!result.ok) return { ok: false, reason: "ai_error", error: result.error };

  const verified = verifyMatch(
    result.output,
    candidateFacts(match.candidate),
    match.job.requirements.map((r) => r.id),
  );
  if (sensitiveTermsIn(verified).length) {
    return {
      ok: false,
      reason: "sensitive",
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
    created_by: requestedBy,
  });
  if (insertError)
    return { ok: false, reason: "store_failed", error: "The assessment could not be stored." };

  const { error: updateError } = await admin
    .from("job_matches")
    .update({
      score: score.score,
      score_version: SCORE_VERSION,
      explanation: verified.explanation.slice(0, 4000),
    })
    .eq("id", match.id)
    .eq("organization_id", match.organizationId);
  if (updateError)
    return { ok: false, reason: "store_failed", error: "The score could not be saved." };

  return { ok: true, score };
}
