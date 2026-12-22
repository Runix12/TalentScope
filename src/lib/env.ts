import { z } from "zod";

/**
 * Environment configuration.
 *
 * Every integration is optional in Phase 1: the application must start and
 * render without Supabase or Claude credentials and show a "not configured"
 * state instead. Values are validated with Zod; invalid values are treated as
 * "not configured" and reported, never silently used.
 *
 * Public values (NEXT_PUBLIC_*) are inlined into the browser bundle by Next.js.
 * Server-only values must never be read from client components — use
 * `getServerEnv()` from server code only (see `src/lib/env.server.ts`).
 */

const optionalString = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .optional();

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: optionalString.pipe(z.url({ protocol: /^https?$/ }).optional()),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: optionalString,
  NEXT_PUBLIC_WORKSPACE_NAME: optionalString,
});

export const serverEnvSchema = z.object({
  ANTHROPIC_API_KEY: optionalString,
  ANTHROPIC_MODEL: optionalString,
  SUPABASE_SECRET_KEY: optionalString,
  /**
   * "fixture" swaps the Claude API for deterministic test output. Only honoured
   * against a LOCAL Supabase stack (e2e tests); never in a hosted environment.
   */
  TALENTSCOPE_AI_PROVIDER: optionalString.pipe(z.enum(["fixture"]).optional()),
  /** Comma-separated e-mail domains allowed to sign in (defence in depth next to the single-tenant Entra ID app). */
  AUTH_ALLOWED_EMAIL_DOMAINS: optionalString,
  /** "true" enables e-mail/password sign-in, only when Supabase runs on localhost. For local development and e2e tests. */
  TALENTSCOPE_DEV_PASSWORD_LOGIN: optionalString,
  /**
   * "true" adds sign-in by e-mail link (prototype phase, before Microsoft sign-in is set up).
   * Only active together with AUTH_ALLOWED_EMAIL_DOMAINS; access still requires an invitation.
   */
  TALENTSCOPE_EMAIL_LINK_SIGNIN: optionalString,
  /**
   * Shared secret for the weekly automation endpoint (n8n sends it as a Bearer
   * token). At least 32 characters; the endpoint stays disabled otherwise.
   */
  TALENTSCOPE_AUTOMATION_SECRET: optionalString,
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

export type EnvParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; data: Partial<T>; issues: string[] };

export function parseEnv<T extends z.ZodType>(
  schema: T,
  source: Record<string, string | undefined>,
): EnvParseResult<z.infer<T>> {
  const result = schema.safeParse(source);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  return {
    ok: false,
    data: {},
    issues: result.error.issues.map(
      (issue) => `${issue.path.join(".") || "env"}: ${issue.message}`,
    ),
  };
}

export const DEFAULT_WORKSPACE_NAME = "ABN Cleanroom Technology";

/**
 * Public environment. NEXT_PUBLIC_* variables must be referenced literally so
 * Next.js can inline them in the client bundle.
 */
export function getPublicEnv(): EnvParseResult<PublicEnv> {
  return parseEnv(publicEnvSchema, {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_WORKSPACE_NAME: process.env.NEXT_PUBLIC_WORKSPACE_NAME,
  });
}

export function getWorkspaceName(): string {
  const env = getPublicEnv();
  return (env.ok && env.data.NEXT_PUBLIC_WORKSPACE_NAME) || DEFAULT_WORKSPACE_NAME;
}
