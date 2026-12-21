import "server-only";

import { MIN_AUTOMATION_SECRET_LENGTH, isUsableAutomationSecret } from "@/lib/automation/auth";
import { getClaudeStatus } from "@/lib/claude/config";
import { getServerEnv } from "@/lib/env.server";
import type { IntegrationStatus } from "@/lib/integrations";
import { getSupabaseStatus } from "@/lib/supabase/config";

/** Configuration status of every integration. Never returns secret values. */
export function getIntegrationStatuses(): IntegrationStatus[] {
  return [
    getSupabaseStatus(),
    getClaudeStatus(),
    {
      id: "sourcing",
      name: "Authorized sourcing providers",
      state: "not_configured",
      detail:
        "Controlled CSV import is available (Sourcing). No API provider is approved yet: LinkedIn only via an approved integration, data providers after a vendor assessment and contract.",
      phase: 5,
    },
    getAutomationStatus(),
  ];
}

function getAutomationStatus(): IntegrationStatus {
  const base = { id: "n8n", name: "n8n weekly automation", phase: 6 } as const;
  const env = getServerEnv();
  const secret = env.ok ? env.data.TALENTSCOPE_AUTOMATION_SECRET : undefined;
  if (!secret) {
    return {
      ...base,
      state: "not_configured",
      detail:
        "No automation secret set, so the weekly endpoint is switched off. Runs can still be started by hand from Sourcing.",
    };
  }
  if (!isUsableAutomationSecret(secret)) {
    return {
      ...base,
      state: "invalid",
      detail: `The automation secret is shorter than ${MIN_AUTOMATION_SECRET_LENGTH} characters, so the endpoint stays switched off.`,
    };
  }
  return {
    ...base,
    state: "configured",
    detail:
      "The weekly endpoint accepts calls from n8n. Whether n8n actually calls it shows in the run log under Sourcing.",
  };
}
