import { execFileSync } from "node:child_process";

/**
 * Reads the URL and publishable key of the LOCAL Supabase stack (`supabase start`).
 * These are local development values, never committed and never a hosted project.
 */
export function localSupabaseEnv() {
  const out = execFileSync("npx", ["supabase", "status", "-o", "json"], {
    encoding: "utf8",
    env: { ...process.env, DO_NOT_TRACK: "1" },
    stdio: ["ignore", "pipe", "ignore"],
  });
  const status = JSON.parse(out.slice(out.indexOf("{")));
  const url = status.API_URL;
  const key = status.PUBLISHABLE_KEY ?? status.ANON_KEY;
  if (!url || !key) throw new Error("Local Supabase is not running. Start it with `npm run db:start`.");
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) throw new Error(`Refusing non-local Supabase URL ${url}`);
  return {
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
    TALENTSCOPE_DEV_PASSWORD_LOGIN: "true",
    NEXT_DIST_DIR: ".next-e2e-auth",
  };
}
