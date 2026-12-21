import { defineConfig, devices } from "@playwright/test";

import { localSupabaseEnv } from "./scripts/local-supabase.mjs";

/**
 * Signed-in e2e suite against the LOCAL Supabase stack (seeded, fictional users).
 * Prerequisites: `npm run db:start` and `npm run build:e2e-auth`.
 * Tests share database state, so they run serially; global setup resets the database.
 */
const PORT = Number(process.env.E2E_AUTH_PORT ?? 3211);

export default defineConfig({
  testDir: "./tests/e2e-auth",
  globalSetup: "./tests/e2e-auth/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "off" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://127.0.0.1:${PORT}/sign-in`,
    env: localSupabaseEnv(),
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
