import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

/** Most AI requests one user can make per hour (vacancy analyses plus match assessments). */
export const AI_REQUESTS_PER_HOUR = 60;

export const AI_QUOTA_MESSAGE = `You reached the limit of ${AI_REQUESTS_PER_HOUR} AI requests per hour. Try again later.`;

/**
 * Per-user hourly limit on AI calls, counted from stored assessments. Protects
 * the Claude API budget against runaway clicks or a misused account. The weekly
 * automation has its own per-run cap and is not counted here.
 */
export async function withinAiQuota(
  admin: SupabaseClient<Database>,
  userId: string,
): Promise<boolean> {
  const since = new Date(Date.now() - 3_600_000).toISOString();
  const { count, error } = await admin
    .from("ai_assessments")
    .select("id", { count: "exact", head: true })
    .eq("created_by", userId)
    .gte("created_at", since);
  // If the count cannot be read, fail closed: no AI call.
  if (error) return false;
  return (count ?? 0) < AI_REQUESTS_PER_HOUR;
}
