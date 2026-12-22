import "server-only";

import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { ACCESS_PENDING_PATH, SIGN_IN_PATH } from "@/lib/auth/rules";
import { hasPermission, type Permission, type Role } from "@/lib/permissions";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface SessionUser {
  id: string;
  email: string | null;
}

export interface MemberProfile {
  id: string;
  email: string;
  fullName: string | null;
  role: Role;
  organizationId: string;
  organizationName: string;
}

/**
 * The caller's authentication state, resolved on the server per request.
 * - `demo`: Supabase is not configured; the app runs in the Phase 1 demo mode.
 * - `signed_out`: no valid session.
 * - `no_access`: signed in, but no profile (not invited yet) or the profile is deactivated.
 * - `member`: active member of an organization.
 */
export type AuthContext =
  | { status: "demo" }
  | { status: "signed_out" }
  | { status: "no_access"; user: SessionUser; reason: "not_invited" | "deactivated" }
  | { status: "member"; user: SessionUser; profile: MemberProfile };

export const getAuthContext = cache(async (): Promise<AuthContext> => {
  // Demo mode (no Supabase) stays fully static.
  if (!isSupabaseConfigured()) return { status: "demo" };
  // Authentication is request-time; this also lets the Supabase client read the clock.
  await connection();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { status: "demo" };

  // getClaims() validates the JWT signature; never trust getSession() on the server.
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return { status: "signed_out" };

  const user: SessionUser = { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null };

  // RLS lets users read their own profile even when deactivated; the organization
  // is only readable for active members.
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, is_active, organization:organizations(id, name)")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) return { status: "no_access", user, reason: "not_invited" };
  if (!profile.is_active || !profile.organization) return { status: "no_access", user, reason: "deactivated" };

  return {
    status: "member",
    user,
    profile: {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      role: profile.role,
      organizationId: profile.organization.id,
      organizationName: profile.organization.name,
    },
  };
});

/**
 * For pages: returns the member, or redirects. In demo mode returns `null` so
 * pages keep rendering their Phase 1 demo content.
 */
export async function requireMember(): Promise<MemberProfile | null> {
  const auth = await getAuthContext();
  switch (auth.status) {
    case "demo":
      return null;
    case "signed_out":
      redirect(SIGN_IN_PATH);
    case "no_access":
      redirect(ACCESS_PENDING_PATH);
    case "member":
      return auth.profile;
  }
}

export type PermissionCheck =
  | { ok: true; profile: MemberProfile }
  | { ok: false; reason: "not_configured" | "signed_out" | "forbidden" };

/**
 * For server actions and route handlers: checks a permission without redirecting.
 * RLS enforces the same rule in the database; this check gives a clear error early.
 */
export async function checkPermission(permission: Permission): Promise<PermissionCheck> {
  const auth = await getAuthContext();
  if (auth.status === "demo") return { ok: false, reason: "not_configured" };
  if (auth.status !== "member") return { ok: false, reason: auth.status === "signed_out" ? "signed_out" : "forbidden" };
  if (!hasPermission(auth.profile.role, permission)) return { ok: false, reason: "forbidden" };
  return { ok: true, profile: auth.profile };
}
