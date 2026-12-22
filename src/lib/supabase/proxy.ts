import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { SIGN_IN_PATH, isPublicPath, safeNextPath } from "@/lib/auth/rules";
import { getSupabaseConfig } from "@/lib/supabase/config";

/**
 * Refreshes the Supabase auth session cookie on each request and sends visitors
 * without a session to the sign-in page. No-op in demo mode (Supabase not configured).
 *
 * This is an optimistic check only: pages and server actions verify the session
 * again (getAuthContext) and the database enforces access with RLS.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const config = getSupabaseConfig();
  if (!config) return response;

  const supabase = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // Do not run code between client creation and getClaims(): it refreshes the token.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  const { pathname, search } = request.nextUrl;
  if (!signedIn && !isPublicPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = SIGN_IN_PATH;
    url.search = "";
    const next = safeNextPath(`${pathname}${search}`);
    if (next !== "/dashboard") url.searchParams.set("next", next);
    const redirect = NextResponse.redirect(url);
    // Keep any refreshed/cleared auth cookies.
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}
