import "server-only";

import { DEMO_DASHBOARD_DATA } from "@/features/dashboard/demo-data";
import type { DashboardData } from "@/features/dashboard/types";

/**
 * Data access for the dashboard. Phase 1 has no database, so it returns the
 * labelled demo dataset. Phase 3 replaces this with organization-scoped
 * Supabase queries (RLS-enforced) and sets `isDemo: false`.
 */
export async function getDashboardData(): Promise<DashboardData> {
  return DEMO_DASHBOARD_DATA;
}
