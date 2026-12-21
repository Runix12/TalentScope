"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { databaseErrorMessage, formText, validationFailure, type ActionResult } from "@/lib/actions";
import { checkPermission } from "@/lib/auth/session.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";
import {
  JOB_STATUS_TRANSITIONS,
  JOB_STATUS_LABELS,
  jobInputSchema,
  jobStatusSchema,
  requirementInputSchema,
} from "@/lib/validation/job";

/** Vacancy changes need jobs:write; RLS enforces the same rule in the database. */
async function writer() {
  const check = await checkPermission("jobs:write");
  if (!check.ok) return { ok: false, error: "You are not allowed to change vacancies." } as const;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Authentication is not configured." } as const;
  return { ok: true, supabase } as const;
}

function parseJobForm(formData: FormData) {
  return jobInputSchema.safeParse({
    title: formData.get("title") ?? "",
    functionGroup: formData.get("functionGroup") ?? "",
    department: formText(formData, "department"),
    description: formText(formData, "description"),
    region: formText(formData, "region"),
    location: formText(formData, "location"),
    languages: formData.getAll("languages"),
    ownerId: formText(formData, "ownerId"),
    status: formText(formData, "status"),
  });
}

function toRow(input: ReturnType<typeof jobInputSchema.parse>) {
  return {
    title: input.title,
    function_group: input.functionGroup,
    department: input.department ?? null,
    description: input.description ?? null,
    region: input.region ?? null,
    location: input.location ?? null,
    languages: input.languages,
    owner_id: input.ownerId ?? null,
  };
}

export async function createJob(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = parseJobForm(formData);
  if (!parsed.success) return validationFailure(parsed.error);
  const ctx = await writer();
  if (!ctx.ok) return ctx;

  const { data, error } = await ctx.supabase
    .from("jobs")
    .insert({ ...toRow(parsed.data), status: parsed.data.status })
    .select("id")
    .single();
  if (error) return { ok: false, error: databaseErrorMessage(error.code, "The vacancy could not be created.") };
  revalidatePath("/jobs");
  redirect(`/jobs/${data.id}`);
}

export async function updateJob(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = uuidSchema.safeParse(formData.get("id"));
  const parsed = parseJobForm(formData);
  if (!id.success) return { ok: false, error: "Unknown vacancy." };
  if (!parsed.success) return validationFailure(parsed.error);
  const ctx = await writer();
  if (!ctx.ok) return ctx;

  const { data, error } = await ctx.supabase.from("jobs").update(toRow(parsed.data)).eq("id", id.data).select("id");
  if (error) return { ok: false, error: databaseErrorMessage(error.code) };
  if (!data.length) return { ok: false, error: "Vacancy not found." };
  revalidatePath("/jobs");
  redirect(`/jobs/${id.data}`);
}

const statusChangeSchema = z.object({ id: uuidSchema, status: jobStatusSchema });

export async function changeJobStatus(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = statusChangeSchema.safeParse({ id: formData.get("id"), status: formData.get("status") });
  if (!parsed.success) return { ok: false, error: "Invalid status." };
  const ctx = await writer();
  if (!ctx.ok) return ctx;

  const { data: current } = await ctx.supabase.from("jobs").select("status").eq("id", parsed.data.id).maybeSingle();
  if (!current) return { ok: false, error: "Vacancy not found." };
  if (!JOB_STATUS_TRANSITIONS[current.status].includes(parsed.data.status)) {
    return { ok: false, error: `A ${JOB_STATUS_LABELS[current.status].toLowerCase()} vacancy cannot become ${JOB_STATUS_LABELS[parsed.data.status].toLowerCase()}.` };
  }
  const { error } = await ctx.supabase.from("jobs").update({ status: parsed.data.status }).eq("id", parsed.data.id);
  if (error) return { ok: false, error: databaseErrorMessage(error.code) };
  revalidatePath("/jobs");
  revalidatePath(`/jobs/${parsed.data.id}`);
  return { ok: true, message: `Vacancy is now ${JOB_STATUS_LABELS[parsed.data.status].toLowerCase()}.` };
}

export async function addRequirement(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = requirementInputSchema.safeParse({
    jobId: formData.get("jobId"),
    criterion: formData.get("criterion") ?? "",
    requirementType: formData.get("requirementType"),
    weight: formText(formData, "weight"),
  });
  if (!parsed.success) return validationFailure(parsed.error);
  const ctx = await writer();
  if (!ctx.ok) return ctx;

  const { count } = await ctx.supabase
    .from("job_requirements")
    .select("id", { count: "exact", head: true })
    .eq("job_id", parsed.data.jobId);
  const { error } = await ctx.supabase.from("job_requirements").insert({
    job_id: parsed.data.jobId,
    criterion: parsed.data.criterion,
    requirement_type: parsed.data.requirementType,
    weight: parsed.data.weight ?? null,
    sort_order: count ?? 0,
  });
  if (error) return { ok: false, error: databaseErrorMessage(error.code, "The requirement could not be added.") };
  revalidatePath(`/jobs/${parsed.data.jobId}`);
  return { ok: true, message: "Requirement added." };
}

export async function removeRequirement(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = z.object({ id: uuidSchema, jobId: uuidSchema }).safeParse({ id: formData.get("id"), jobId: formData.get("jobId") });
  if (!parsed.success) return { ok: false, error: "Unknown requirement." };
  const ctx = await writer();
  if (!ctx.ok) return ctx;

  const { data, error } = await ctx.supabase.from("job_requirements").delete().eq("id", parsed.data.id).select("id");
  if (error) return { ok: false, error: databaseErrorMessage(error.code) };
  if (!data.length) return { ok: false, error: "Requirement not found." };
  revalidatePath(`/jobs/${parsed.data.jobId}`);
  return { ok: true, message: "Requirement removed." };
}
