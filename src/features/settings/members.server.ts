import "server-only";

import type { Role } from "@/lib/permissions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface MemberRow {
  id: string;
  email: string;
  fullName: string | null;
  role: Role;
  isActive: boolean;
}

export interface InvitationRow {
  id: string;
  email: string;
  role: Role;
  expiresAt: string;
}

/** Members of the caller's organization (RLS scopes the query). */
export async function listMembers(): Promise<MemberRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, is_active")
    .order("is_active", { ascending: false })
    .order("email");
  if (error) throw new Error("Could not load members");
  return data.map((p) => ({ id: p.id, email: p.email, fullName: p.full_name, role: p.role, isActive: p.is_active }));
}

/** Open (not accepted, not revoked, not expired) invitations. Only admins can read invitations. */
export async function listOpenInvitations(): Promise<InvitationRow[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("invitations")
    .select("id, email, role, expires_at")
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load invitations");
  return data.map((i) => ({ id: i.id, email: i.email, role: i.role, expiresAt: i.expires_at }));
}

export interface RetentionSummary {
  months: number;
  candidates: number;
  expired: number;
  nextExpiry: string | null;
}

/** Retention period of the caller's organization and how many candidates are past it. */
export async function getRetentionSummary(organizationId: string): Promise<RetentionSummary | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const [org, all, expired, next] = await Promise.all([
    supabase.from("organizations").select("candidate_retention_months").eq("id", organizationId).single(),
    supabase.from("candidate_retention").select("candidate_id", { count: "exact", head: true }),
    supabase.from("candidate_retention").select("candidate_id", { count: "exact", head: true }).eq("retention_expired", true),
    supabase
      .from("candidate_retention")
      .select("retention_expires_at")
      .eq("retention_expired", false)
      .order("retention_expires_at")
      .limit(1)
      .maybeSingle(),
  ]);
  if (org.error) throw new Error("Could not load the retention period");
  return {
    months: org.data.candidate_retention_months,
    candidates: all.count ?? 0,
    expired: expired.count ?? 0,
    nextExpiry: next.data?.retention_expires_at ?? null,
  };
}
