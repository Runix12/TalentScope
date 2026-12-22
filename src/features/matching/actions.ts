"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/actions";
import { getAiProvider } from "@/lib/ai/provider.server";
import { AI_QUOTA_MESSAGE, withinAiQuota } from "@/lib/ai/quota.server";
import { checkPermission } from "@/lib/auth/session.server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";

import { assessMatch } from "./assess.server";
import { loadMatchForAi } from "./queries.server";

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
  const provider = getAiProvider();
  const admin = createSupabaseAdminClient();
  if (!provider || !admin)
    return { ok: false, error: "AI matching is not configured on this server." };
  if (!(await withinAiQuota(admin, check.profile.id))) return { ok: false, error: AI_QUOTA_MESSAGE };

  const outcome = await assessMatch(admin, provider, match, check.profile.id);
  if (!outcome.ok) return { ok: false, error: outcome.error };
  const score = outcome.score;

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
