import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

import { fixtureJobAnalysis, fixtureMatchAssessment } from "@/lib/ai/fixture";
import { JOB_ANALYSIS_SYSTEM, MATCH_ASSESSMENT_SYSTEM } from "@/lib/ai/prompts";
import {
  jobAnalysisSchema,
  matchAssessmentSchema,
  type JobAnalysis,
  type MatchAssessmentOutput,
} from "@/lib/ai/schemas";
import { isDevPasswordLoginEnabled } from "@/lib/auth/rules";
import { createClaudeClient } from "@/lib/claude/client";
import { getPublicEnv, getServerEnv } from "@/lib/env.server";

export type AiResult<T> = { ok: true; output: T; model: string } | { ok: false; error: string };

export interface AiProvider {
  kind: "claude" | "fixture";
  analyzeJob(input: string): Promise<AiResult<JobAnalysis>>;
  assessMatch(input: string): Promise<AiResult<MatchAssessmentOutput>>;
}

/** Models that accept server-side refusal fallbacks with `fallbacks: "default"`. */
const FALLBACK_MODELS = new Set([
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-sonnet-5-5",
  "claude-fable-5-1",
  "claude-fable-5-2",
]);

async function callClaude<T>(
  claude: { client: Anthropic; model: string },
  system: string,
  input: string,
  schema: z.ZodType<T>,
): Promise<AiResult<T>> {
  try {
    const withFallback = FALLBACK_MODELS.has(claude.model);
    const response = await claude.client.beta.messages.parse({
      model: claude.model,
      max_tokens: 16000,
      system,
      messages: [{ role: "user", content: input }],
      output_config: { effort: "high", format: betaZodOutputFormat(schema) },
      ...(withFallback
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
        : {}),
    });
    if (response.stop_reason === "refusal") {
      return { ok: false, error: "The AI declined this request. Nothing was stored." };
    }
    if (response.stop_reason === "max_tokens") {
      return {
        ok: false,
        error: "The AI answer was cut off. Nothing was stored; please try again.",
      };
    }
    const parsed = schema.safeParse(response.parsed_output);
    if (!parsed.success)
      return {
        ok: false,
        error: "The AI answer did not match the expected format. Nothing was stored.",
      };
    return { ok: true, output: parsed.data, model: response.model };
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      return {
        ok: false,
        error: "The AI service is busy (rate limit). Please try again in a minute.",
      };
    }
    if (
      error instanceof Anthropic.AuthenticationError ||
      error instanceof Anthropic.PermissionDeniedError
    ) {
      return {
        ok: false,
        error:
          "The AI service rejected the API key. An administrator must check the configuration.",
      };
    }
    if (error instanceof Anthropic.APIError) {
      return {
        ok: false,
        error: `The AI service returned an error (${error.status ?? "no status"}). Nothing was stored.`,
      };
    }
    return { ok: false, error: "The AI service could not be reached. Nothing was stored." };
  }
}

/** Fixture output is allowed only against a local Supabase stack (automated tests). */
function fixtureAllowed(): boolean {
  const env = getServerEnv();
  const pub = getPublicEnv();
  if (!env.ok || env.data.TALENTSCOPE_AI_PROVIDER !== "fixture" || !pub.ok) return false;
  return isDevPasswordLoginEnabled("true", pub.data.NEXT_PUBLIC_SUPABASE_URL);
}

/**
 * The configured AI provider, or null when AI is switched off (no API key).
 * Callers must then show "not configured" — never placeholder output.
 */
export function getAiProvider(): AiProvider | null {
  if (fixtureAllowed()) {
    return {
      kind: "fixture",
      analyzeJob: async (input) => ({
        ok: true,
        output: fixtureJobAnalysis(input),
        model: "fixture-local-test",
      }),
      assessMatch: async (input) => ({
        ok: true,
        output: fixtureMatchAssessment(input),
        model: "fixture-local-test",
      }),
    };
  }
  const claude = createClaudeClient();
  if (!claude) return null;
  return {
    kind: "claude",
    analyzeJob: (input) => callClaude(claude, JOB_ANALYSIS_SYSTEM, input, jobAnalysisSchema),
    assessMatch: (input) =>
      callClaude(claude, MATCH_ASSESSMENT_SYSTEM, input, matchAssessmentSchema),
  };
}
