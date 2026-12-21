import { afterEach, describe, expect, it, vi } from "vitest";

import { getClaudeConfig, getClaudeStatus, DEFAULT_CLAUDE_MODEL } from "@/lib/claude/config";
import { getSupabaseConfig, getSupabaseStatus } from "@/lib/supabase/config";

afterEach(() => vi.unstubAllEnvs());

describe("integration status", () => {
  it("reports Supabase and Claude as not configured without credentials", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(getSupabaseConfig()).toBeNull();
    expect(getSupabaseStatus().state).toBe("not_configured");
    expect(getClaudeConfig()).toBeNull();
    expect(getClaudeStatus().state).toBe("not_configured");
  });

  it("reports invalid Supabase configuration", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "ftp://nope");
    expect(getSupabaseStatus().state).toBe("invalid");
  });

  it("uses the default Claude model and never exposes the key in status text", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-test-secret-value");
    vi.stubEnv("ANTHROPIC_MODEL", "");
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb-secret-test-value");
    expect(getClaudeConfig()?.model).toBe(DEFAULT_CLAUDE_MODEL);
    const status = getClaudeStatus();
    expect(status.state).toBe("configured");
    expect(status.detail).not.toContain("sk-ant-test-secret-value");
    expect(status.detail).not.toContain("sb-secret-test-value");
  });

  it("keeps AI switched off when results cannot be stored server-side", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-test-secret-value");
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    expect(getClaudeStatus().state).toBe("not_configured");
  });
});

describe("n8n automation status", () => {
  it("follows the automation secret", async () => {
    const { getIntegrationStatuses } = await import("@/lib/integrations.server");
    const n8n = () => getIntegrationStatuses().find((s) => s.id === "n8n");
    vi.stubEnv("TALENTSCOPE_AUTOMATION_SECRET", "");
    expect(n8n()?.state).toBe("not_configured");
    vi.stubEnv("TALENTSCOPE_AUTOMATION_SECRET", "too-short");
    expect(n8n()?.state).toBe("invalid");
    vi.stubEnv("TALENTSCOPE_AUTOMATION_SECRET", "x".repeat(48));
    expect(n8n()?.state).toBe("configured");
    expect(JSON.stringify(getIntegrationStatuses())).not.toContain("x".repeat(48));
  });
});
