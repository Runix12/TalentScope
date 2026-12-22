"use server";

import { revalidatePath } from "next/cache";

import {
  databaseErrorMessage,
  formText,
  validationFailure,
  type ActionResult,
} from "@/lib/actions";
import { checkPermission } from "@/lib/auth/session.server";
import type { Permission } from "@/lib/permissions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  CONTACT_ACTIVITY_TYPES,
  activityInputSchema,
  consentEventSchema,
  consentInputSchema,
  linkMatchSchema,
  occurredAtFor,
  stageChangeSchema,
  taskInputSchema,
  taskStatusChangeSchema,
} from "@/lib/validation/crm";
import { PIPELINE_STAGES } from "@/lib/validation/pipeline";

/** Permission check in the app; RLS enforces the same rule in the database. */
async function client(permission: Permission, denied: string) {
  const check = await checkPermission(permission);
  if (!check.ok) return { ok: false, error: denied } as const;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Authentication is not configured." } as const;
  return { ok: true, supabase } as const;
}

function refresh(candidateId: string, jobId?: string) {
  revalidatePath(`/candidates/${candidateId}`);
  revalidatePath("/pipeline");
  revalidatePath("/dashboard");
  if (jobId) {
    revalidatePath(`/pipeline/${jobId}`);
    revalidatePath(`/jobs/${jobId}`);
  }
}

const stageLabel = (id: string) => PIPELINE_STAGES.find((s) => s.id === id)?.label ?? id;

// ---------------------------------------------------------------------------
// Pipeline
// ---------------------------------------------------------------------------

export async function linkCandidateToJob(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = linkMatchSchema.safeParse({
    candidateId: formData.get("candidateId"),
    jobId: formData.get("jobId") ?? "",
    stage: formText(formData, "stage"),
  });
  if (!parsed.success) return validationFailure(parsed.error);
  const ctx = await client("pipeline:update", "You are not allowed to change the pipeline.");
  if (!ctx.ok) return ctx;

  const { error } = await ctx.supabase
    .from("job_matches")
    .insert({
      candidate_id: parsed.data.candidateId,
      job_id: parsed.data.jobId,
      stage: parsed.data.stage,
    });
  if (error) {
    return {
      ok: false,
      error:
        error.code === "23505"
          ? "This candidate is already linked to that vacancy."
          : databaseErrorMessage(error.code),
    };
  }
  refresh(parsed.data.candidateId, parsed.data.jobId);
  return { ok: true, message: `Linked in stage ${stageLabel(parsed.data.stage)}.` };
}

/**
 * Moves a candidate–vacancy match to another stage. Always an explicit
 * recruiter action; the database records the actor and keeps the history.
 */
export async function changeStage(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = stageChangeSchema.safeParse({
    matchId: formData.get("matchId"),
    stage: formData.get("stage"),
    note: formText(formData, "note"),
  });
  if (!parsed.success) return validationFailure(parsed.error);
  const ctx = await client("pipeline:update", "You are not allowed to change the pipeline.");
  if (!ctx.ok) return ctx;

  const { data, error } = await ctx.supabase
    .from("job_matches")
    .update({ stage: parsed.data.stage })
    .eq("id", parsed.data.matchId)
    .select("candidate_id, job_id");
  if (error) return { ok: false, error: databaseErrorMessage(error.code) };
  const match = data?.[0];
  if (!match) return { ok: false, error: "This vacancy link no longer exists." };

  if (parsed.data.note) {
    const { error: noteError } = await ctx.supabase.from("activities").insert({
      candidate_id: match.candidate_id,
      job_match_id: parsed.data.matchId,
      activity_type: "note",
      notes: `Stage → ${stageLabel(parsed.data.stage)}: ${parsed.data.note}`,
    });
    if (noteError) {
      refresh(match.candidate_id, match.job_id);
      return { ok: false, error: "The stage was changed, but the note could not be saved." };
    }
  }
  refresh(match.candidate_id, match.job_id);
  return { ok: true, message: `Moved to ${stageLabel(parsed.data.stage)}.` };
}

// ---------------------------------------------------------------------------
// Activities and tasks
// ---------------------------------------------------------------------------

export async function logActivity(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = activityInputSchema.safeParse({
    candidateId: formData.get("candidateId"),
    jobMatchId: formText(formData, "jobMatchId"),
    type: formData.get("type"),
    notes: formText(formData, "notes"),
    occurredOn: formText(formData, "occurredOn"),
  });
  if (!parsed.success) return validationFailure(parsed.error);
  const ctx = await client("activities:write", "You are not allowed to log activities.");
  if (!ctx.ok) return ctx;

  const { error } = await ctx.supabase.from("activities").insert({
    candidate_id: parsed.data.candidateId,
    job_match_id: parsed.data.jobMatchId ?? null,
    activity_type: parsed.data.type,
    notes: parsed.data.notes ?? null,
    occurred_at: occurredAtFor(parsed.data.occurredOn),
  });
  if (error) return { ok: false, error: databaseErrorMessage(error.code) };
  refresh(parsed.data.candidateId);
  return {
    ok: true,
    message: CONTACT_ACTIVITY_TYPES.has(parsed.data.type)
      ? "Contact logged. The retention period restarts from this date."
      : "Activity logged.",
  };
}

export async function createTask(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = taskInputSchema.safeParse({
    candidateId: formData.get("candidateId"),
    jobMatchId: formText(formData, "jobMatchId"),
    description: formData.get("description") ?? "",
    dueDate: formText(formData, "dueDate"),
    assignedUserId: formText(formData, "assignedUserId"),
  });
  if (!parsed.success) return validationFailure(parsed.error);
  const ctx = await client("activities:write", "You are not allowed to create tasks.");
  if (!ctx.ok) return ctx;

  const { error } = await ctx.supabase.from("tasks").insert({
    candidate_id: parsed.data.candidateId,
    job_match_id: parsed.data.jobMatchId ?? null,
    description: parsed.data.description,
    due_date: parsed.data.dueDate ?? null,
    assigned_user_id: parsed.data.assignedUserId ?? null,
  });
  if (error) return { ok: false, error: databaseErrorMessage(error.code) };
  refresh(parsed.data.candidateId);
  return { ok: true, message: "Task created." };
}

export async function setTaskStatus(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = taskStatusChangeSchema.safeParse({
    id: formData.get("id"),
    candidateId: formData.get("candidateId"),
    status: formData.get("status"),
  });
  if (!parsed.success) return { ok: false, error: "Unknown task." };
  const ctx = await client("activities:write", "You are not allowed to change tasks.");
  if (!ctx.ok) return ctx;

  const { data, error } = await ctx.supabase
    .from("tasks")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id)
    .eq("candidate_id", parsed.data.candidateId)
    .select("id");
  if (error) return { ok: false, error: databaseErrorMessage(error.code) };
  if (!data?.length) return { ok: false, error: "This task no longer exists." };
  refresh(parsed.data.candidateId);
  return { ok: true, message: parsed.data.status === "open" ? "Task reopened." : "Task updated." };
}

// ---------------------------------------------------------------------------
// GDPR records
// ---------------------------------------------------------------------------

export async function addConsentRecord(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = consentInputSchema.safeParse({
    candidateId: formData.get("candidateId"),
    purpose: formData.get("purpose") ?? "",
    legalBasis: formData.get("legalBasis"),
    informationSource: formText(formData, "informationSource"),
    noticeStatus: formText(formData, "noticeStatus"),
    noticeSentOn: formText(formData, "noticeSentOn"),
  });
  if (!parsed.success) return validationFailure(parsed.error);
  const ctx = await client("candidates:write", "You are not allowed to change privacy records.");
  if (!ctx.ok) return ctx;

  const { error } = await ctx.supabase.from("consent_records").insert({
    candidate_id: parsed.data.candidateId,
    purpose: parsed.data.purpose,
    legal_basis: parsed.data.legalBasis,
    information_source: parsed.data.informationSource ?? null,
    notice_status: parsed.data.noticeStatus,
    notice_sent_at: parsed.data.noticeSentOn ? occurredAtFor(parsed.data.noticeSentOn) : null,
  });
  if (error) return { ok: false, error: databaseErrorMessage(error.code) };
  refresh(parsed.data.candidateId);
  return { ok: true, message: "Legal basis recorded." };
}

/** Records that the notice was sent, or that the candidate objected / withdrew consent. */
export async function recordConsentEvent(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = consentEventSchema.safeParse({
    id: formData.get("id"),
    candidateId: formData.get("candidateId"),
    event: formData.get("event"),
  });
  if (!parsed.success) return { ok: false, error: "Unknown record." };
  const ctx = await client("candidates:write", "You are not allowed to change privacy records.");
  if (!ctx.ok) return ctx;

  const now = new Date().toISOString();
  const patch =
    parsed.data.event === "notice_sent"
      ? { notice_status: "sent", notice_sent_at: now }
      : parsed.data.event === "objection"
        ? { objection_at: now }
        : { withdrawal_at: now };
  const { data, error } = await ctx.supabase
    .from("consent_records")
    .update(patch)
    .eq("id", parsed.data.id)
    .eq("candidate_id", parsed.data.candidateId)
    .select("id");
  if (error) return { ok: false, error: databaseErrorMessage(error.code) };
  if (!data?.length) return { ok: false, error: "This record no longer exists." };
  refresh(parsed.data.candidateId);
  return {
    ok: true,
    message:
      parsed.data.event === "notice_sent"
        ? "Notice marked as sent."
        : "Recorded. Stop processing for this purpose and review whether the profile must be deleted.",
  };
}
