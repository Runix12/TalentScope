import { describe, expect, it } from "vitest";

import { parseEnv, publicEnvSchema, serverEnvSchema } from "@/lib/env";

describe("environment validation", () => {
  it("accepts an empty environment (app must start without credentials)", () => {
    const result = parseEnv(publicEnvSchema, {});
    expect(result.ok).toBe(true);
    expect(result.ok && result.data.NEXT_PUBLIC_SUPABASE_URL).toBeUndefined();
  });

  it("treats empty strings as not configured", () => {
    const result = parseEnv(serverEnvSchema, { ANTHROPIC_API_KEY: "  " });
    expect(result.ok && result.data.ANTHROPIC_API_KEY).toBeUndefined();
  });

  it("rejects a malformed Supabase URL", () => {
    const result = parseEnv(publicEnvSchema, { NEXT_PUBLIC_SUPABASE_URL: "not a url" });
    expect(result.ok).toBe(false);
    expect(!result.ok && result.issues[0]).toMatch(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("accepts a valid Supabase configuration", () => {
    const result = parseEnv(publicEnvSchema, {
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    });
    expect(result.ok).toBe(true);
  });
});
