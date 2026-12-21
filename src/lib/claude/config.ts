import "server-only";

import { getServerEnv } from "@/lib/env.server";
import type { IntegrationStatus } from "@/lib/integrations";

/** Default model for structured analysis. Override with ANTHROPIC_MODEL. */
export const DEFAULT_CLAUDE_MODEL = "claude-opus-5-5";

// Prompt and schema versions live in src/lib/ai (prompts.ts, schemas.ts).

export interface ClaudeConfig {
  apiKey: string;
  model: string;
}

export function getClaudeConfig(): ClaudeConfig | null {
  const env = getServerEnv();
  if (!env.ok || !env.data.ANTHROPIC_API_KEY) return null;
  return {
    apiKey: env.data.ANTHROPIC_API_KEY,
    model: env.data.ANTHROPIC_MODEL ?? DEFAULT_CLAUDE_MODEL,
  };
}

export function getClaudeStatus(): IntegrationStatus {
  const base = { id: "claude", name: "Anthropic Claude API (AI analysis)", phase: 4 } as const;
  const env = getServerEnv();
  if (!env.ok) {
    return {
      ...base,
      state: "invalid",
      detail: "Claude environment variables are present but invalid.",
    };
  }
  if (!env.data.ANTHROPIC_API_KEY) {
    return {
      ...base,
      state: "not_configured",
      detail:
        "No API key set. AI vacancy analysis and matching are switched off; no AI output is shown.",
    };
  }
  if (!env.data.SUPABASE_SECRET_KEY) {
    return {
      ...base,
      state: "not_configured",
      detail:
        "API key present, but SUPABASE_SECRET_KEY is missing on the server, so AI results cannot be stored. AI is switched off.",
    };
  }
  return {
    ...base,
    state: "configured",
    detail: `Key present (model: ${env.data.ANTHROPIC_MODEL ?? DEFAULT_CLAUDE_MODEL}). Used for vacancy analysis and matching, on a recruiter's request only.`,
  };
}
