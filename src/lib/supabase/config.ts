import { getPublicEnv } from "@/lib/env";
import type { IntegrationStatus } from "@/lib/integrations";

export interface SupabaseConfig {
  url: string;
  publishableKey: string;
}

/**
 * Returns the Supabase configuration, or `null` when Supabase is not configured.
 * Callers must handle `null` and render a "not configured" state.
 */
export function getSupabaseConfig(): SupabaseConfig | null {
  const env = getPublicEnv();
  if (!env.ok) return null;
  const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key } = env.data;
  if (!url || !key) return null;
  return { url, publishableKey: key };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export function getSupabaseStatus(): IntegrationStatus {
  const env = getPublicEnv();
  const base = { id: "supabase", name: "Supabase (database & auth)", phase: 2 } as const;
  if (!env.ok) {
    return { ...base, state: "invalid", detail: "Supabase environment variables are present but invalid." };
  }
  if (!getSupabaseConfig()) {
    return {
      ...base,
      state: "not_configured",
      detail: "No Supabase project connected. Authentication and data storage arrive in Phase 2.",
    };
  }
  return {
    ...base,
    state: "configured",
    detail: "Credentials present. Connection is not verified until Phase 2 adds auth and schema.",
  };
}
