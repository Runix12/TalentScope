import { NextResponse, type NextRequest } from "next/server";

import { checkPermission } from "@/lib/auth/session.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";

function json(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Data subject access request (GDPR art. 15 and 20): everything TalentScope
 * holds about one candidate, as JSON. Admins only (retention:manage); read with
 * the admin's own client, so RLS keeps it inside the organization. Every export
 * is written to the audit log before the data is returned.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return json(404, { error: "Candidate not found." });
  const check = await checkPermission("retention:manage");
  if (!check.ok) return json(403, { error: "Only admins can export candidate data." });
  const supabase = await createSupabaseServerClient();
  if (!supabase) return json(503, { error: "Authentication is not configured." });

  const { data: candidate } = await supabase
    .from("candidates")
    .select("*")
    .eq("id", id.data)
    .maybeSingle();
  if (!candidate) return json(404, { error: "Candidate not found." });

  const [sources, experience, education, skills, consent, matches, activities, tasks, retention] =
    await Promise.all([
      supabase.from("candidate_sources").select("*").eq("candidate_id", id.data),
      supabase.from("candidate_experience").select("*").eq("candidate_id", id.data),
      supabase.from("candidate_education").select("*").eq("candidate_id", id.data),
      supabase.from("candidate_skills").select("*").eq("candidate_id", id.data),
      supabase.from("consent_records").select("*").eq("candidate_id", id.data),
      supabase
        .from("job_matches")
        .select(
          "id, stage, score, score_version, explanation, created_at, stage_changed_at, jobs(title)",
        )
        .eq("candidate_id", id.data),
      supabase
        .from("activities")
        .select("activity_type, notes, occurred_at, job_match_id")
        .eq("candidate_id", id.data),
      supabase
        .from("tasks")
        .select("description, due_date, status, created_at, job_match_id")
        .eq("candidate_id", id.data),
      supabase
        .from("candidate_retention")
        .select("last_contact_at, retention_expires_at")
        .eq("candidate_id", id.data),
    ]);
  const matchIds = (matches.data ?? []).map((m) => m.id);
  const [stageEvents, assessments] = matchIds.length
    ? await Promise.all([
        supabase
          .from("job_match_stage_events")
          .select("job_match_id, from_stage, to_stage, actor_type, created_at")
          .in("job_match_id", matchIds),
        supabase
          .from("ai_assessments")
          .select(
            "entity_id, assessment_type, model, prompt_version, schema_version, output, created_at",
          )
          .eq("entity_type", "job_match")
          .in("entity_id", matchIds),
      ])
    : [{ data: [] }, { data: [] }];

  const { error: auditError } = await supabase.rpc("record_data_export", {
    p_candidate_id: id.data,
  });
  if (auditError)
    return json(500, { error: "The export could not be recorded, so nothing was exported." });

  const body = {
    exportedAt: new Date().toISOString(),
    purpose: "Data subject access request (GDPR art. 15/20)",
    note: "AI match scores are support signals for recruiters; no decision was taken automatically.",
    candidate,
    sources: sources.data ?? [],
    experience: experience.data ?? [],
    education: education.data ?? [],
    skills: skills.data ?? [],
    consentAndPrivacyNotices: consent.data ?? [],
    retention: retention.data?.[0] ?? null,
    vacancyMatches: matches.data ?? [],
    stageHistory: stageEvents.data ?? [],
    aiAssessments: assessments.data ?? [],
    activities: activities.data ?? [],
    tasks: tasks.data ?? [],
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="candidate-${id.data}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
