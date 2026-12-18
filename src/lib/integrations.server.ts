import "server-only";

import { getClaudeStatus } from "@/lib/claude/config";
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
      detail: "No provider selected or approved. Only official APIs, licensed providers or controlled imports will be added (Phase 5).",
      phase: 5,
    },
    {
      id: "n8n",
      name: "n8n weekly automation",
      state: "not_configured",
      detail: "Scheduled sourcing runs and weekly summaries are added in Phase 6.",
      phase: 6,
    },
  ];
}
