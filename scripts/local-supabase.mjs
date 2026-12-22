import { execFileSync } from "node:child_process";

/**
 * Reads the URL, publishable key and secret key of the LOCAL Supabase stack (`supabase start`).
 * These are local development values, never committed and never a hosted project.
 */
/** Fixed test value for the local automation endpoint. Not a real secret: local stack only. */
export const LOCAL_AUTOMATION_SECRET = "local-e2e-automation-secret-not-for-production";

export function localSupabaseEnv() {
  const out = execFileSync("npx", ["supabase", "status", "-o", "json"], {
    encoding: "utf8",
    env: { ...process.env, DO_NOT_TRACK: "1" },
    stdio: ["ignore", "pipe", "ignore"],
  });
  const status = JSON.parse(out.slice(out.indexOf("{")));
  const url = status.API_URL;
  const key = status.PUBLISHABLE_KEY ?? status.ANON_KEY;
  const secret = status.SECRET_KEY ?? status.SERVICE_ROLE_KEY;
  if (!url || !key || !secret) throw new Error("Local Supabase is not running. Start it with `npm run db:start`.");
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) throw new Error(`Refusing non-local Supabase URL ${url}`);
  return {
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
    SUPABASE_SECRET_KEY: secret,
    TALENTSCOPE_DEV_PASSWORD_LOGIN: "true",
    TALENTSCOPE_EMAIL_LINK_SIGNIN: "true",
    AUTH_ALLOWED_EMAIL_DOMAINS: "example.com",
    TALENTSCOPE_AI_PROVIDER: "fixture",
    TALENTSCOPE_AUTOMATION_SECRET: LOCAL_AUTOMATION_SECRET,
    NEXT_DIST_DIR: ".next-e2e-auth",
  };
}
