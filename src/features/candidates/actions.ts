"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { findPossibleDuplicates } from "@/features/candidates/queries.server";
import { databaseErrorMessage, formText, validationFailure, type ActionResult } from "@/lib/actions";
import { checkPermission } from "@/lib/auth/session.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  candidateInputSchema,
  educationInputSchema,
  experienceInputSchema,
  newCandidateSchema,
  skillInputSchema,
} from "@/lib/validation/candidate";
import { uuidSchema } from "@/lib/validation/common";

/** Candidate changes need candidates:write; RLS enforces the same rule in the database. */
async function writer() {
  const check = await checkPermission("candidates:write");
  if (!check.ok) return { ok: false, error: "You are not allowed to change candidates." } as const;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Authentication is not configured." } as const;
  return { ok: true, supabase, profile: check.profile } as const;
}

function candidateFields(formData: FormData) {
  return {
    fullName: formData.get("fullName") ?? "",
    headline: formText(formData, "headline"),
    currentCompany: formText(formData, "currentCompany"),
    location: formText(formData, "location"),
    region: formText(formData, "region"),
    email: formText(formData, "email"),
    phone: formText(formData, "phone"),
    languages: formData.getAll("languages"),
    profileUrl: formText(formData, "profileUrl"),
    profileSummary: formText(formData, "profileSummary"),
  };
}

function toRow(input: z.infer<typeof candidateInputSchema>) {
  return {
    full_name: input.fullName,
    headline: input.headline ?? null,
    current_company: input.currentCompany ?? null,
    location: input.location ?? null,
    region: input.region ?? null,
    country: input.region ? "BE" : null,
    email: input.email ?? null,
    phone: input.phone ?? null,
    languages: input.languages,
    profile_url: input.profileUrl ?? null,
    profile_summary: input.profileSummary ?? null,
  };
}

const EMAIL_TAKEN = "Another candidate already has this e-mail address.";

export async function createCandidate(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = newCandidateSchema.safeParse({
    ...candidateFields(formData),
    origin: formData.get("origin"),
    confirmDuplicate: formText(formData, "confirmDuplicate"),
  });
  if (!parsed.success) return validationFailure(parsed.error);
  const ctx = await writer();
  if (!ctx.ok) return ctx;

  const dupes = await findPossibleDuplicates({ email: parsed.data.email, fullName: parsed.data.fullName, currentCompany: parsed.data.currentCompany });
  if (dupes.byEmail) {
    return { ok: false, error: `${EMAIL_TAKEN} Open ${dupes.byEmail.fullName} instead of creating a new record.`, fieldErrors: { email: EMAIL_TAKEN } };
  }
  if (dupes.byName.length > 0 && !parsed.data.confirmDuplicate) {
    return {
      ok: false,
      error: `A candidate named ${dupes.byName[0].fullName} at the same company already exists. Check it first, or confirm that this is a different person.`,
      fieldErrors: { confirmDuplicate: "Possible duplicate" },
    };
  }

  const { data: candidate, error } = await ctx.supabase.from("candidates").insert(toRow(parsed.data)).select("id").single();
  if (error) {
    if (error.code === "23505") return { ok: false, error: EMAIL_TAKEN, fieldErrors: { email: EMAIL_TAKEN } };
    return { ok: false, error: databaseErrorMessage(error.code, "The candidate could not be created.") };
  }

  // Provenance: every profile records where it came from and when.
  const { error: sourceError } = await ctx.supabase.from("candidate_sources").insert({
    candidate_id: candidate.id,
    provider: parsed.data.origin,
    source_reference: `manual:${candidate.id}`,
    collected_at: new Date().toISOString(),
    permitted_use: { entered_by: ctx.profile.id, method: "manual_entry" },
  });
  if (sourceError) {
    await ctx.supabase.from("candidates").delete().eq("id", candidate.id);
    return { ok: false, error: "The candidate could not be saved with its source. Nothing was stored." };
  }

  revalidatePath("/candidates");
  redirect(`/candidates/${candidate.id}`);
}

export async function updateCandidate(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = uuidSchema.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Unknown candidate." };
  const parsed = candidateInputSchema.safeParse(candidateFields(formData));
  if (!parsed.success) return validationFailure(parsed.error);
  const ctx = await writer();
  if (!ctx.ok) return ctx;

  const { data, error } = await ctx.supabase.from("candidates").update(toRow(parsed.data)).eq("id", id.data).select("id");
  if (error) {
    if (error.code === "23505") return { ok: false, error: EMAIL_TAKEN, fieldErrors: { email: EMAIL_TAKEN } };
    return { ok: false, error: databaseErrorMessage(error.code) };
  }
  if (!data.length) return { ok: false, error: "Candidate not found." };
  revalidatePath("/candidates");
  redirect(`/candidates/${id.data}`);
}

/**
 * Permanently deletes a candidate and everything linked to them (experience,
 * sources, matches, activities, ...). Used for expired retention and erasure
 * requests. The audit log keeps that the record was deleted, without its values.
 */
export async function deleteCandidate(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = z
    .object({ id: uuidSchema, confirm: z.literal("delete", { message: "Type delete to confirm." }) })
    .safeParse({ id: formData.get("id"), confirm: (formText(formData, "confirm") ?? "").toLowerCase() });
  if (!parsed.success) return validationFailure(parsed.error, "Type delete to confirm.");
  const ctx = await writer();
  if (!ctx.ok) return ctx;

  const { data, error } = await ctx.supabase.from("candidates").delete().eq("id", parsed.data.id).select("id");
  if (error) return { ok: false, error: databaseErrorMessage(error.code, "The candidate could not be deleted.") };
  if (!data.length) return { ok: false, error: "Candidate not found." };
  revalidatePath("/candidates");
  redirect("/candidates?deleted=1");
}

async function insertChild(
  table: "candidate_experience" | "candidate_education" | "candidate_skills",
  candidateId: string,
  row: Record<string, string | null>,
  label: string,
): Promise<ActionResult> {
  const ctx = await writer();
  if (!ctx.ok) return ctx;
  // Recruiter-entered facts have no source_id: the UI shows them as "entered by a recruiter".
  const { error } = await ctx.supabase.from(table).insert({ candidate_id: candidateId, ...row } as never);
  if (error) return { ok: false, error: databaseErrorMessage(error.code, `The ${label} could not be added.`) };
  revalidatePath(`/candidates/${candidateId}`);
  return { ok: true, message: `${label[0].toUpperCase()}${label.slice(1)} added.` };
}

export async function addExperience(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = experienceInputSchema.safeParse({
    candidateId: formData.get("candidateId"),
    employer: formText(formData, "employer"),
    title: formText(formData, "title"),
    startDate: formText(formData, "startDate"),
    endDate: formText(formData, "endDate"),
  });
  if (!parsed.success) return validationFailure(parsed.error);
  const v = parsed.data;
  return insertChild(
    "candidate_experience",
    v.candidateId,
    { employer: v.employer ?? null, title: v.title ?? null, start_date: v.startDate ?? null, end_date: v.endDate ?? null },
    "work experience",
  );
}

export async function addEducation(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = educationInputSchema.safeParse({
    candidateId: formData.get("candidateId"),
    institution: formText(formData, "institution"),
    qualification: formText(formData, "qualification"),
    field: formText(formData, "field"),
    startDate: formText(formData, "startDate"),
    endDate: formText(formData, "endDate"),
  });
  if (!parsed.success) return validationFailure(parsed.error);
  const v = parsed.data;
  return insertChild(
    "candidate_education",
    v.candidateId,
    {
      institution: v.institution ?? null,
      qualification: v.qualification ?? null,
      field: v.field ?? null,
      start_date: v.startDate ?? null,
      end_date: v.endDate ?? null,
    },
    "education",
  );
}

export async function addSkill(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = skillInputSchema.safeParse({
    candidateId: formData.get("candidateId"),
    skill: formData.get("skill") ?? "",
    evidence: formText(formData, "evidence"),
  });
  if (!parsed.success) return validationFailure(parsed.error);
  return insertChild(
    "candidate_skills",
    parsed.data.candidateId,
    { skill: parsed.data.skill, evidence: parsed.data.evidence ?? null },
    "skill",
  );
}

const removeSchema = z.object({
  id: uuidSchema,
  candidateId: uuidSchema,
  kind: z.enum(["candidate_experience", "candidate_education", "candidate_skills"]),
});

export async function removeCandidateItem(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = removeSchema.safeParse({ id: formData.get("id"), candidateId: formData.get("candidateId"), kind: formData.get("kind") });
  if (!parsed.success) return { ok: false, error: "Unknown item." };
  const ctx = await writer();
  if (!ctx.ok) return ctx;
  const { data, error } = await ctx.supabase.from(parsed.data.kind).delete().eq("id", parsed.data.id).select("id");
  if (error) return { ok: false, error: databaseErrorMessage(error.code) };
  if (!data.length) return { ok: false, error: "Item not found." };
  revalidatePath(`/candidates/${parsed.data.candidateId}`);
  return { ok: true, message: "Removed." };
}
