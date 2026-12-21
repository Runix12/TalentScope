"use server";

import { revalidatePath } from "next/cache";

import { checkPermission } from "@/lib/auth/session.server";
import {
  changeRoleSchema,
  inviteMemberSchema,
  memberErrorMessage,
  retentionSchema,
  revokeInvitationSchema,
  setActiveSchema,
  type ActionResult,
} from "@/lib/validation/members";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * User management for admins. Every action re-checks the permission on the
 * server; RLS, column grants and the protect_profiles trigger enforce the same
 * rules in the database (including "no self role change" and "keep one admin").
 * Changes are recorded in the audit log by database triggers.
 */

async function adminClient() {
  const check = await checkPermission("users:manage");
  if (!check.ok) return { ok: false, error: "You are not allowed to manage users." } as const;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Authentication is not configured." } as const;
  return { ok: true, supabase, profile: check.profile } as const;
}

function done(message: string): ActionResult {
  revalidatePath("/settings");
  return { ok: true, message };
}

export async function inviteMember(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = inviteMemberSchema.safeParse({ email: formData.get("email"), role: formData.get("role") });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const ctx = await adminClient();
  if (!ctx.ok) return ctx;

  const { data: existing } = await ctx.supabase
    .from("profiles")
    .select("id")
    .eq("email", parsed.data.email)
    .maybeSingle();
  if (existing) return { ok: false, error: "This person is already a member." };

  // organization_id and invited_by default to the caller's session in the database.
  const { error } = await ctx.supabase.from("invitations").insert({ email: parsed.data.email, role: parsed.data.role });
  if (error) return { ok: false, error: memberErrorMessage(error.code, "The invitation could not be created.") };
  return done(`Invitation created for ${parsed.data.email}. They can now sign in with Microsoft.`);
}

export async function revokeInvitation(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = revokeInvitationSchema.safeParse({ invitationId: formData.get("invitationId") });
  if (!parsed.success) return { ok: false, error: "Invalid invitation." };

  const ctx = await adminClient();
  if (!ctx.ok) return ctx;

  const { data, error } = await ctx.supabase
    .from("invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", parsed.data.invitationId)
    .is("accepted_at", null)
    .select("id");
  if (error) return { ok: false, error: memberErrorMessage(error.code) };
  if (!data.length) return { ok: false, error: "Invitation not found or already used." };
  return done("Invitation revoked.");
}

export async function changeMemberRole(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = changeRoleSchema.safeParse({ profileId: formData.get("profileId"), role: formData.get("role") });
  if (!parsed.success) return { ok: false, error: "Invalid role." };

  const ctx = await adminClient();
  if (!ctx.ok) return ctx;
  if (parsed.data.profileId === ctx.profile.id) return { ok: false, error: "You cannot change your own role." };

  const { data, error } = await ctx.supabase
    .from("profiles")
    .update({ role: parsed.data.role })
    .eq("id", parsed.data.profileId)
    .select("id");
  if (error) return { ok: false, error: memberErrorMessage(error.code) };
  if (!data.length) return { ok: false, error: "Member not found." };
  return done("Role updated.");
}

export async function setMemberActive(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = setActiveSchema.safeParse({ profileId: formData.get("profileId"), active: formData.get("active") });
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  const ctx = await adminClient();
  if (!ctx.ok) return ctx;
  if (parsed.data.profileId === ctx.profile.id) return { ok: false, error: "You cannot deactivate yourself." };

  const { data, error } = await ctx.supabase
    .from("profiles")
    .update({ is_active: parsed.data.active })
    .eq("id", parsed.data.profileId)
    .select("id");
  if (error) return { ok: false, error: memberErrorMessage(error.code) };
  if (!data.length) return { ok: false, error: "Member not found." };
  return done(parsed.data.active ? "Member reactivated." : "Member deactivated.");
}

export async function updateRetention(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = retentionSchema.safeParse({ months: formData.get("months") });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid period." };

  const check = await checkPermission("retention:manage");
  if (!check.ok) return { ok: false, error: "You are not allowed to change the retention period." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Authentication is not configured." };

  const { data, error } = await supabase
    .from("organizations")
    .update({ candidate_retention_months: parsed.data.months })
    .eq("id", check.profile.organizationId)
    .select("id");
  if (error || !data.length) return { ok: false, error: memberErrorMessage(error?.code) };
  return done(`Retention period set to ${parsed.data.months} months.`);
}
