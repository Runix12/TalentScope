/**
 * Pure authentication rules (no I/O), shared by the proxy, route handlers and
 * server actions, and unit-tested in tests/unit/auth-rules.test.ts.
 */

export const SIGN_IN_PATH = "/sign-in";
export const ACCESS_PENDING_PATH = "/access-pending";
export const AUTH_CALLBACK_PATH = "/auth/callback";
export const DEFAULT_AFTER_SIGN_IN = "/dashboard";
/** Machine-to-machine endpoints: no session, they check their own shared secret. */
export const AUTOMATION_API_PATH = "/api/automation";
/** Uptime monitoring: up/down only, no data. */
export const HEALTH_PATH = "/api/health";

/** Paths reachable without a session. Everything else requires sign-in when Supabase is configured. */
const PUBLIC_PATHS = [SIGN_IN_PATH, AUTH_CALLBACK_PATH, AUTOMATION_API_PATH, HEALTH_PATH];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * Only same-origin, absolute paths are accepted as a post-sign-in target.
 * Anything else (full URLs, protocol-relative "//host", backslashes) falls back
 * to the dashboard, which prevents open redirects.
 */
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) return DEFAULT_AFTER_SIGN_IN;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return DEFAULT_AFTER_SIGN_IN;
  if (/[\u0000-\u001f]/.test(value)) return DEFAULT_AFTER_SIGN_IN;
  if (isPublicPath(value.split("?")[0]) || value.startsWith(ACCESS_PENDING_PATH)) return DEFAULT_AFTER_SIGN_IN;
  return value;
}

export function parseAllowedDomains(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((domain) => domain.trim().toLowerCase().replace(/^@/, ""))
    .filter((domain) => domain.length > 0);
}

/** An empty allow-list allows every domain (the identity provider decides). */
export function isEmailDomainAllowed(email: string | null | undefined, allowedDomains: string[]): boolean {
  if (allowedDomains.length === 0) return true;
  if (!email) return false;
  const at = email.lastIndexOf("@");
  if (at < 1) return false;
  return allowedDomains.includes(email.slice(at + 1).toLowerCase());
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Password sign-in exists for local development and automated tests only. It
 * needs the explicit flag AND a Supabase instance on this machine, so it can
 * never be switched on against a hosted project by setting one variable.
 */
export function isDevPasswordLoginEnabled(flag: string | undefined, supabaseUrl: string | undefined): boolean {
  if (flag !== "true" || !supabaseUrl) return false;
  try {
    return LOCAL_HOSTS.has(new URL(supabaseUrl).hostname);
  } catch {
    return false;
  }
}

/**
 * Sign-in by e-mail link is meant for the prototype phase, before the Microsoft
 * Entra ID app exists. It needs the explicit flag AND a non-empty domain
 * allow-list, so a link can never be sent to an arbitrary address. Access itself
 * still requires an invitation (no profile, no data).
 */
export function isEmailLinkSignInEnabled(flag: string | undefined, allowedDomains: string[]): boolean {
  return flag === "true" && allowedDomains.length > 0;
}

export const SIGN_IN_ERRORS = {
  callback: "Sign-in could not be completed. Please try again.",
  domain: "This account is not allowed to use TalentScope. Sign in with your ABN Cleanroom Technology account.",
  provider: "Microsoft sign-in is not available right now. Please try again later.",
  credentials: "E-mail or password is incorrect.",
  email: "Enter a valid e-mail address.",
  email_link: "The sign-in link could not be sent. Please wait a few minutes and try again.",
  not_configured: "Authentication is not configured for this environment.",
} as const;

export type SignInError = keyof typeof SIGN_IN_ERRORS;

export function signInErrorMessage(code: unknown): string | null {
  return typeof code === "string" && Object.hasOwn(SIGN_IN_ERRORS, code) ? SIGN_IN_ERRORS[code as SignInError] : null;
}
