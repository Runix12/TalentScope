import { NextResponse } from "next/server";

import { createSupabaseAdminClient } from "@/lib/supabase/admin.server";
import { getSupabaseConfig } from "@/lib/supabase/config";

/**
 * Liveness and database check for uptime monitoring. Public, no session needed,
 * and returns no data, versions or configuration details beyond up/down.
 */
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  if (!getSupabaseConfig()) {
    return NextResponse.json({ status: "ok", database: "not_configured" }, { headers });
  }
  const admin = createSupabaseAdminClient();
  if (!admin)
    return NextResponse.json(
      { status: "degraded", database: "not_configured" },
      { status: 503, headers },
    );
  const started = Date.now();
  const { error } = await admin
    .from("organizations")
    .select("id", { head: true, count: "exact" })
    .limit(1);
  if (error)
    return NextResponse.json({ status: "down", database: "unavailable" }, { status: 503, headers });
  return NextResponse.json(
    { status: "ok", database: "ok", latencyMs: Date.now() - started },
    { headers },
  );
}
