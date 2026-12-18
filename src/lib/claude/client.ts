import "server-only";

import Anthropic from "@anthropic-ai/sdk";

import { getClaudeConfig } from "@/lib/claude/config";

/**
 * Server-only Anthropic client factory. Returns `null` when no API key is
 * configured; callers must surface a "not configured" state rather than
 * fabricating output.
 *
 * Phase 1 makes no API calls. From Phase 4, every structured output must be
 * validated with a Zod schema before it is stored (see src/lib/validation) and
 * stored together with the model id and prompt version.
 */
export function createClaudeClient(): { client: Anthropic; model: string } | null {
  const config = getClaudeConfig();
  if (!config) return null;
  return { client: new Anthropic({ apiKey: config.apiKey }), model: config.model };
}
