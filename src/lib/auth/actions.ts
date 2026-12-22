"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getServerEnv } from "@/lib/env.server";
import {
  ACCESS_PENDING_PATH,
  AUTH_CALLBACK_PATH,
  DEFAULT_AFTER_SIGN_IN,
  SIGN_IN_PATH,
  isDevPasswordLoginEnabled,
  isEmailDomainAllowed,
  isEmailLinkSignInEnabled,
  parseAllowedDomains,
  safeNextPath,
} from "@/lib/auth/rules";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") || host?.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

function signInRedirect(error: string, next?: string): never {
  const params = new URLSearchParams({ error });
  if (next && next !== DEFAULT_AFTER_SIGN_IN) params.set("next", next);
  redirect(`${SIGN_IN_PATH}?${params.toString()}`);
}

/** Starts the Microsoft Entra ID (Azure) OAuth flow. Supabase only redirects to allow-listed URLs. */
export async function signInWithMicrosoft(formData: FormData): Promise<void> {
  const next = safeNextPath(formData.get("next"));
  const supabase = await createSupabaseServerClient();
  if (!supabase) signInRedirect("not_configured");

  const redirectTo = `${await requestOrigin()}${AUTH_CALLBACK_PATH}?next=${encodeURIComponent(next)}`;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "azure",
    options: { scopes: "email", redirectTo },
  });
  if (error || !data.url) signInRedirect("provider", next);
  redirect(data.url);
}

const passwordSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
  next: z.string().optional(),
});

/** Local development and e2e tests only; see isDevPasswordLoginEnabled. */
export async function signInWithPassword(formData: FormData): Promise<void> {
  const env = getServerEnv();
  const config = getSupabaseConfig();
  if (!env.ok || !isDevPasswordLoginEnabled(env.data.TALENTSCOPE_DEV_PASSWORD_LOGIN, config?.url)) {
    signInRedirect("not_configured");
  }

  const parsed = passwordSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });
  const next = safeNextPath(parsed.success ? parsed.data.next : undefined);
  if (!parsed.success) signInRedirect("credentials", next);

  const supabase = await createSupabaseServerClient();
  if (!supabase) signInRedirect("not_configured");

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) signInRedirect("credentials", next);

  if (!isEmailDomainAllowed(parsed.data.email, parseAllowedDomains(env.data.AUTH_ALLOWED_EMAIL_DOMAINS))) {
    await supabase.auth.signOut();
    signInRedirect("domain");
  }
  redirect(next);
}

const emailLinkSchema = z.object({
  email: z.email().max(254),
  next: z.string().optional(),
});

/**
 * Prototype sign-in: Supabase e-mails a one-time link that returns to the auth
 * callback (PKCE, same browser). Only for addresses on the domain allow-list;
 * the callback checks the domain again and access still requires an invitation.
 * The response does not reveal whether an address has access.
 */
export async function signInWithEmailLink(formData: FormData): Promise<void> {
  const env = getServerEnv();
  const allowed = parseAllowedDomains(env.ok ? env.data.AUTH_ALLOWED_EMAIL_DOMAINS : undefined);
  if (!env.ok || !isEmailLinkSignInEnabled(env.data.TALENTSCOPE_EMAIL_LINK_SIGNIN, allowed)) {
    signInRedirect("not_configured");
  }

  const parsed = emailLinkSchema.safeParse({
    email: formData.get("email"),
    next: formData.get("next") ?? undefined,
  });
  const next = safeNextPath(parsed.success ? parsed.data.next : undefined);
  if (!parsed.success) signInRedirect("email", next);
  const email = parsed.data.email.trim().toLowerCase();
  if (!isEmailDomainAllowed(email, allowed)) signInRedirect("domain", next);

  const supabase = await createSupabaseServerClient();
  if (!supabase) signInRedirect("not_configured");

  const emailRedirectTo = `${await requestOrigin()}${AUTH_CALLBACK_PATH}?next=${encodeURIComponent(next)}`;
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo, shouldCreateUser: true },
  });
  if (error) signInRedirect("email_link", next);
  redirect(`${SIGN_IN_PATH}?sent=1`);
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut();
  redirect(SIGN_IN_PATH);
}

/** Lets a signed-in user without access pick up an invitation created after their first sign-in. */
export async function checkInvitationAgain(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(DEFAULT_AFTER_SIGN_IN);
  const { data } = await supabase.rpc("claim_invitation");
  redirect(data ? DEFAULT_AFTER_SIGN_IN : `${ACCESS_PENDING_PATH}?checked=1`);
}
