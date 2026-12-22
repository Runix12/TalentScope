"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { databaseErrorMessage, type ActionResult } from "@/lib/actions";
import { getAiProvider } from "@/lib/ai/provider.server";
import { checkPermission } from "@/lib/auth/session.server";
import { manualRunKey } from "@/lib/automation/week";
import { createSupabaseAdminClient } from "@/lib/supabase/admin.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";

import { advanceRun, ensureRun, type RunReport } from "./engine.server";

/** Work done per click; a longer run continues with "Continue". */
const MANUAL_TIME_BUDGET_MS = 25_000;

const settingsSchema = z.object({
  weeklyEnabled: z.boolean(),
  aiMatchingEnabled: z.boolean(),
  maxAssessmentsPerRun: z.coerce
    .number({ message: "Enter a number." })
    .int("Enter a whole number.")
    .min(0, "Use 0 to 200.")
    .max(200, "Use 0 to 200."),
});

export async function updateAutomationSettings(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = settingsSchema.safeParse({
    weeklyEnabled: formData.get("weeklyEnabled") === "on",
    aiMatchingEnabled: formData.get("aiMatchingEnabled") === "on",
    maxAssessmentsPerRun: formData.get("maxAssessmentsPerRun"),
  });
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid settings." };
  const check = await checkPermission("integrations:manage");
  if (!check.ok)
    return { ok: false, error: "You are not allowed to change the automation settings." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Authentication is not configured." };

  const values = {
    weekly_enabled: parsed.data.weeklyEnabled,
    ai_matching_enabled: parsed.data.aiMatchingEnabled,
    max_assessments_per_run: parsed.data.maxAssessmentsPerRun,
  };
  const { data: existing } = await supabase
    .from("automation_settings")
    .select("id")
    .eq("organization_id", check.profile.organizationId)
    .maybeSingle();
  const { error } = existing
    ? await supabase.from("automation_settings").update(values).eq("id", existing.id)
    : await supabase.from("automation_settings").insert(values);
  if (error) return { ok: false, error: databaseErrorMessage(error.code) };

  revalidatePath("/settings");
  revalidatePath("/sourcing");
  return {
    ok: true,
    message: parsed.data.weeklyEnabled
      ? "Automation settings saved. The weekly run is on."
      : "Automation settings saved. The weekly run is paused.",
  };
}

function outcomeMessage(run: RunReport): ActionResult {
  if (run.status === "completed")
    return { ok: true, message: "Run completed. The summary is in the run log." };
  if (run.status === "failed")
    return { ok: false, error: "The run failed. Details are in the run log." };
  return {
    ok: true,
    message: "Part of the run is done. Choose Continue in the run log to process the rest.",
  };
}

/** "Run now": a manual run for the user's organization (sourcing:run). */
export async function startManualRun(): Promise<ActionResult> {
  const check = await checkPermission("sourcing:run");
  if (!check.ok) return { ok: false, error: "You are not allowed to start a run." };
  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  if (!supabase || !admin)
    return { ok: false, error: "Automation is not configured on this server." };

  const { data: running } = await supabase
    .from("automation_runs")
    .select("id")
    .eq("status", "running")
    .limit(1);
  if (running?.length) {
    return { ok: false, error: "A run is already in progress. Continue it from the run log." };
  }

  const run = await ensureRun(
    admin,
    check.profile.organizationId,
    "manual",
    manualRunKey(randomUUID()),
    check.profile.id,
  );
  if (!run) return { ok: false, error: "The run could not be started." };
  const result = await advanceRun(
    { admin, provider: getAiProvider(), deadline: Date.now() + MANUAL_TIME_BUDGET_MS },
    run,
  );
  revalidatePath("/sourcing");
  revalidatePath("/dashboard");
  return outcomeMessage(result);
}

/** Continues an unfinished run of the user's organization. */
export async function continueRun(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const runId = uuidSchema.safeParse(formData.get("runId"));
  if (!runId.success) return { ok: false, error: "Unknown run." };
  const check = await checkPermission("sourcing:run");
  if (!check.ok) return { ok: false, error: "You are not allowed to continue a run." };
  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  if (!supabase || !admin)
    return { ok: false, error: "Automation is not configured on this server." };

  // Read with the user's own client first: RLS decides whether this run is theirs.
  const { data: visible } = await supabase
    .from("automation_runs")
    .select("id")
    .eq("id", runId.data)
    .maybeSingle();
  if (!visible) return { ok: false, error: "Run not found." };
  const { data: run } = await admin
    .from("automation_runs")
    .select("*")
    .eq("id", runId.data)
    .eq("organization_id", check.profile.organizationId)
    .maybeSingle();
  if (!run) return { ok: false, error: "Run not found." };

  const result = await advanceRun(
    { admin, provider: getAiProvider(), deadline: Date.now() + MANUAL_TIME_BUDGET_MS },
    run,
  );
  revalidatePath("/sourcing");
  revalidatePath("/dashboard");
  return outcomeMessage(result);
}
