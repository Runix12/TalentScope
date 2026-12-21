import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getServerEnv } from "@/lib/env.server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/types/database";

/**
 * Privileged Supabase client (secret key, bypasses RLS). Use ONLY for writes
 * the database reserves for the server — AI assessments and match scores —
 * after the caller's access was checked with the user's own client. Always
 * scope queries by organization explicitly. Returns null when not configured.
 */
export function createSupabaseAdminClient(): SupabaseClient<Database> | null {
  const config = getSupabaseConfig();
  const env = getServerEnv();
  if (!config || !env.ok || !env.data.SUPABASE_SECRET_KEY) return null;
  return createClient<Database>(config.url, env.data.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
