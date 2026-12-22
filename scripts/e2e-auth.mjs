// Builds the app against the local Supabase stack into .next-e2e-auth, for the
// signed-in e2e suite (playwright.auth.config.ts). Usage: npm run build:e2e-auth
import { execFileSync } from "node:child_process";

import { localSupabaseEnv } from "./local-supabase.mjs";

execFileSync("npx", ["next", "build"], { stdio: "inherit", env: { ...process.env, ...localSupabaseEnv() } });
