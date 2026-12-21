import { execFileSync } from "node:child_process";

/** Fresh, seeded local database for every run (fictional data only). */
export default async function globalSetup() {
  execFileSync("npx", ["supabase", "db", "reset"], { stdio: "ignore", env: { ...process.env, DO_NOT_TRACK: "1" } });
  // Auth restarts with the reset; wait until it answers.
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch("http://127.0.0.1:54321/auth/v1/health");
      if (res.status < 500) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("Local Supabase auth did not come back after reset");
}
