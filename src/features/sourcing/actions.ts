"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { formText, type ActionResult } from "@/lib/actions";
import { checkPermission } from "@/lib/auth/session.server";
import { IMPORT_ORIGINS, MAX_IMPORT_BYTES, type ImportOrigin } from "@/lib/sourcing/adapter";
import { createSupabaseAdminClient } from "@/lib/supabase/admin.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";

import { runCsvImport } from "./import.server";

const importSchema = z.object({
  jobId: uuidSchema,
  origin: z.enum(Object.keys(IMPORT_ORIGINS) as [ImportOrigin, ...ImportOrigin[]], {
    message: "Choose where the file comes from.",
  }),
  note: z.string().trim().max(300).optional(),
  confirm: z.literal("yes", { message: "Confirm that the data may be used for recruitment." }),
});

/**
 * Starts a controlled candidate import for a vacancy. The recruiter declares
 * the origin of the file and confirms the data may be used for recruitment;
 * both are stored with every imported profile.
 */
export async function importCandidates(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = importSchema.safeParse({
    jobId: formData.get("jobId"),
    origin: formData.get("origin") ?? undefined,
    note: formText(formData, "note"),
    confirm: formData.get("confirm") ?? undefined,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return { ok: false, error: "Check the highlighted fields.", fieldErrors };
  }
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose a CSV file.", fieldErrors: { file: "Choose a CSV file." } };
  }
  if (file.size > MAX_IMPORT_BYTES || !/\.csv$/i.test(file.name)) {
    const message = "Use a .csv file of at most 1 MB.";
    return { ok: false, error: message, fieldErrors: { file: message } };
  }

  const [sourcing, candidates] = await Promise.all([
    checkPermission("sourcing:run"),
    checkPermission("candidates:write"),
  ]);
  if (!sourcing.ok || !candidates.ok)
    return { ok: false, error: "You are not allowed to import candidates." };
  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  if (!supabase) return { ok: false, error: "Authentication is not configured." };
  if (!admin)
    return { ok: false, error: "Imports are not configured on this server (missing server key)." };

  const { data: job } = await supabase
    .from("jobs")
    .select("id, organization_id, status")
    .eq("id", parsed.data.jobId)
    .maybeSingle();
  if (!job || job.organization_id !== sourcing.profile.organizationId) {
    return { ok: false, error: "Vacancy not found." };
  }
  if (job.status === "closed")
    return { ok: false, error: "This vacancy is closed. Reopen it to import candidates." };

  const outcome = await runCsvImport({
    supabase,
    admin,
    userId: sourcing.profile.id,
    organizationId: job.organization_id,
    jobId: job.id,
    origin: parsed.data.origin,
    fileName: file.name.slice(0, 200),
    text: await file.text(),
    note: parsed.data.note ?? null,
  });
  revalidatePath("/sourcing");
  revalidatePath("/candidates");
  revalidatePath(`/pipeline/${job.id}`);
  if (!outcome.ok && !outcome.runId) return { ok: false, error: outcome.error };
  redirect(
    `/sourcing/${outcome.runId}${outcome.ok && outcome.alreadyImported ? "?already=1" : ""}`,
  );
}

const undoSchema = z.object({
  runId: uuidSchema,
  confirm: z.literal("undo", { message: "Type undo to confirm." }),
});

/**
 * Source-level deletion: removes the profiles this import created, except
 * those a recruiter has worked with since (they are kept and counted). Admins
 * only; the database checks the permission again and writes the audit entry.
 */
export async function undoImport(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = undoSchema.safeParse({
    runId: formData.get("runId"),
    confirm: (formText(formData, "confirm") ?? "").toLowerCase(),
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Type undo to confirm." };
  const check = await checkPermission("retention:manage");
  if (!check.ok) return { ok: false, error: "Only admins can undo an import." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Authentication is not configured." };

  const { data, error } = await supabase.rpc("undo_import", { p_run_id: parsed.data.runId });
  if (error) return { ok: false, error: "The import could not be undone." };
  const result = z.object({ removed: z.number(), kept: z.number() }).safeParse(data);
  revalidatePath(`/sourcing/${parsed.data.runId}`);
  revalidatePath("/candidates");
  if (!result.success) return { ok: true, message: "Import undone." };
  const { removed, kept } = result.data;
  return {
    ok: true,
    message:
      `${removed} profile${removed === 1 ? "" : "s"} removed.` +
      (kept ? ` ${kept} kept because a recruiter worked with them; delete those one by one if needed.` : ""),
  };
}
