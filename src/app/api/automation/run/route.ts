import { NextResponse, type NextRequest } from "next/server";

import { advanceWeeklyRuns } from "@/features/automation/engine.server";
import { getAiProvider } from "@/lib/ai/provider.server";
import { checkAutomationAuth } from "@/lib/automation/auth";
import { weeklyRunKey } from "@/lib/automation/week";
import { getServerEnv } from "@/lib/env.server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin.server";

/** n8n calls this again (after a short wait) until `done` is true. */
export const maxDuration = 60;
const TIME_BUDGET_MS = 40_000;

function json(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Weekly automation step, called by n8n with "Authorization: Bearer <secret>".
 * Each call advances the current ISO week's run of every organization that
 * switched the weekly run on, within a time budget. Repeated calls are safe.
 */
export async function POST(request: NextRequest) {
  const env = getServerEnv();
  const secret = env.ok ? env.data.TALENTSCOPE_AUTOMATION_SECRET : undefined;
  const auth = checkAutomationAuth(request.headers.get("authorization"), secret);
  if (auth === "not_configured")
    return json(503, { error: "Automation is not configured on this server." });
  if (auth === "unauthorized") return json(401, { error: "Unauthorized." });

  const admin = createSupabaseAdminClient();
  if (!admin) return json(503, { error: "The database server key is not configured." });

  const runKey = weeklyRunKey(new Date());
  try {
    const reports = await advanceWeeklyRuns(
      { admin, provider: getAiProvider(), deadline: Date.now() + TIME_BUDGET_MS },
      runKey,
    );
    const ids = reports.map((r) => r.organizationId);
    const { data: orgs } = ids.length
      ? await admin.from("organizations").select("id, name").in("id", ids)
      : { data: [] as { id: string; name: string }[] };
    const names = new Map((orgs ?? []).map((o) => [o.id, o.name]));
    return json(200, {
      runKey,
      done: reports.every((r) => r.done),
      runs: reports.map((r) => ({
        id: r.id,
        organization: names.get(r.organizationId) ?? null,
        status: r.status,
        done: r.done,
        lines: r.lines,
        summary: r.summary,
      })),
    });
  } catch {
    return json(500, {
      runKey,
      done: false,
      error: "The weekly run could not be advanced. It is safe to retry.",
    });
  }
}
