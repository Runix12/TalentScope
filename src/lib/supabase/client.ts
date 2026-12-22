"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

import { getSupabaseConfig } from "@/lib/supabase/config";

/**
 * Browser Supabase client. Uses only the publishable key; it is subject to
 * Row Level Security. Returns `null` when Supabase is not configured.
 */
export function createSupabaseBrowserClient(): SupabaseClient<Database> | null {
  const config = getSupabaseConfig();
  if (!config) return null;
  return createBrowserClient<Database>(config.url, config.publishableKey);
}
