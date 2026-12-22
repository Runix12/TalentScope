import { NextResponse, type NextRequest } from "next/server";

import { getServerEnv } from "@/lib/env.server";
import { SIGN_IN_PATH, isEmailDomainAllowed, parseAllowedDomains, safeNextPath } from "@/lib/auth/rules";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * OAuth callback (PKCE): exchanges the code for a session, applies the optional
 * e-mail domain allow-list and claims a pending invitation. Access itself is
 * decided by the user's profile, which only exists after an invitation.
 */
/**
 * The address the browser used. Behind `next start`, request.url can name another
 * host (localhost instead of 127.0.0.1), which would lose the session cookie.
 */
function browserOrigin(request: NextRequest): string {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return request.nextUrl.origin;
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  return `${proto}://${host}`;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"));
  const origin = browserOrigin(request);
  const fail = (error: string) => NextResponse.redirect(new URL(`${SIGN_IN_PATH}?error=${error}`, origin));

  const code = searchParams.get("code");
  const supabase = await createSupabaseServerClient();
  if (!supabase) return fail("not_configured");
  if (!code) return fail("callback");

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return fail("callback");

  const env = getServerEnv();
  const allowed = parseAllowedDomains(env.ok ? env.data.AUTH_ALLOWED_EMAIL_DOMAINS : undefined);
  if (!isEmailDomainAllowed(data.user.email, allowed)) {
    await supabase.auth.signOut();
    return fail("domain");
  }

  // Normally the database trigger already created the profile at first sign-in;
  // this covers users who were invited after signing in once.
  await supabase.rpc("claim_invitation");

  return NextResponse.redirect(new URL(next, origin));
}
