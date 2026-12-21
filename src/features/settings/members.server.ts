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
