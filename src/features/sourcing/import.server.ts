import "server-only";

import { createHash } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { IMPORT_ORIGINS, type ImportOrigin, type NormalizedProfile } from "@/lib/sourcing/adapter";
import { csvImportAdapter } from "@/lib/sourcing/csv-import";
import { addToIndex, buildDedupeIndex, classifyProfile } from "@/lib/sourcing/dedupe";
import type { Database, Json } from "@/types/database";

type Client = SupabaseClient<Database>;

type ResultRow = {
  row_number: number;
  result_status: "new" | "duplicate" | "needs_review" | "error";
  candidate_id: string | null;
  reason: string;
};

export interface ImportRequest {
  /** The recruiter's own client: every candidate write goes through RLS. */
  supabase: Client;
  /** Server-only client, used only for the run log and its results. */
  admin: Client;
  userId: string;
  organizationId: string;
  jobId: string;
  origin: ImportOrigin;
  fileName: string;
  text: string;
  note: string | null;
}

export type ImportOutcome =
  | { ok: true; runId: string; alreadyImported: boolean }
  | { ok: false; error: string; runId?: string };

export const IMPORT_PURPOSE =
  "Recruitment: considering the person for current and future vacancies";

export function importIdempotencyKey(jobId: string, origin: string, text: string): string {
  return `csv:${createHash("sha256").update(`${jobId}\n${origin}\n${text}`).digest("hex")}`;
}

/** Loads everything deduplication needs, through RLS (own organization only). */
async function loadIndex(supabase: Client, provider: string) {
  const [{ data: candidates, error: cError }, { data: sources, error: sError }] = await Promise.all(
    [
      supabase.from("candidates").select("id, full_name, current_company, email").limit(20000),
      supabase
        .from("candidate_sources")
        .select("candidate_id, provider, source_reference")
        .eq("provider", provider)
        .limit(20000),
    ],
  );
  if (cError || sError) return null;
  return buildDedupeIndex(
    candidates.map((c) => ({
      id: c.id,
      fullName: c.full_name,
      currentCompany: c.current_company,
      email: c.email,
    })),
    sources.map((s) => ({
      provider: s.provider,
      sourceReference: s.source_reference,
      candidateId: s.candidate_id,
    })),
  );
}

async function createCandidate(
  req: ImportRequest,
  runId: string,
  profile: NormalizedProfile,
  collectedAt: string,
): Promise<{ id: string } | { error: string }> {
  const { supabase, origin } = req;
  const { data: candidate, error } = await supabase
    .from("candidates")
    .insert({
      full_name: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      headline: profile.headline,
      current_company: profile.currentCompany,
      location: profile.location,
      region: profile.region,
      country: "BE",
      languages: profile.languages,
      profile_url: profile.profileUrl,
    })
    .select("id")
    .single();
  if (error) {
    return {
      error:
        error.code === "23505"
          ? "E-mail address already used by another profile."
          : "Profile could not be created.",
    };
  }
  const rollback = async (message: string) => {
    await supabase.from("candidates").delete().eq("id", candidate.id);
    return { error: message };
  };

  const { data: source, error: sourceError } = await supabase
    .from("candidate_sources")
    .insert({
      candidate_id: candidate.id,
      provider: origin,
      source_reference: profile.sourceReference,
      collected_at: collectedAt,
      permitted_use: permittedUse(req, runId),
    })
    .select("id")
    .single();
  if (sourceError) return rollback("Source record could not be stored; nothing was kept.");

  if (profile.currentTitle || profile.currentCompany) {
    const { error: expError } = await supabase.from("candidate_experience").insert({
      candidate_id: candidate.id,
      source_id: source.id,
      title: profile.currentTitle,
      employer: profile.currentCompany,
    });
    if (expError) return rollback("Work experience could not be stored; nothing was kept.");
  }
  if (profile.skills.length) {
    const { error: skillError } = await supabase.from("candidate_skills").insert(
      profile.skills.map((skill) => ({
        candidate_id: candidate.id,
        source_id: source.id,
        skill,
        evidence: `Listed in the import (${IMPORT_ORIGINS[origin]})`,
      })),
    );
    if (skillError) return rollback("Skills could not be stored; nothing was kept.");
  }
  // GDPR art. 14: the person must be informed; the profile shows this as pending.
  const { error: consentError } = await supabase.from("consent_records").insert({
    candidate_id: candidate.id,
    purpose: IMPORT_PURPOSE,
    legal_basis: "legitimate_interest",
    information_source: IMPORT_ORIGINS[origin],
    notice_status: "not_sent",
  });
  if (consentError) return rollback("Legal basis could not be recorded; nothing was kept.");
  return { id: candidate.id };
}

function permittedUse(req: ImportRequest, runId: string): NonNullable<Json> {
  return {
    method: "csv_import",
    origin: req.origin,
    declared_by: req.userId,
    sourcing_run_id: runId,
    file_name: req.fileName,
    ...(req.note ? { note: req.note } : {}),
  };
}

/**
 * Executes one controlled import as a sourcing run. Retry-safe: the same file
 * for the same vacancy and origin maps to the same run and is not imported
 * twice. Never moves a candidate beyond "Discovered".
 */
export async function runCsvImport(req: ImportRequest): Promise<ImportOutcome> {
  const { supabase, admin } = req;
  const key = importIdempotencyKey(req.jobId, req.origin, req.text);

  const { data: existing } = await supabase
    .from("sourcing_runs")
    .select("id")
    .eq("idempotency_key", key)
    .maybeSingle();
  if (existing) return { ok: true, runId: existing.id, alreadyImported: true };

  const read = csvImportAdapter.read(req.text);
  const { data: run, error: runError } = await supabase
    .from("sourcing_runs")
    .insert({
      job_id: req.jobId,
      source: csvImportAdapter.id,
      idempotency_key: key,
      query_config: {
        adapter: csvImportAdapter.id,
        origin: req.origin,
        origin_label: IMPORT_ORIGINS[req.origin],
        file_name: req.fileName,
        rows: read.rows.length,
        columns: read.columns,
        target_country: "BE",
        ...(req.note ? { note: req.note } : {}),
      },
    })
    .select("id")
    .single();
  if (runError) {
    return {
      ok: false,
      error:
        runError.code === "23505"
          ? "This file is already being imported."
          : "The sourcing run could not be created.",
    };
  }
  const runId = run.id;
  const startedAt = new Date().toISOString();
  const finish = async (fields: Database["public"]["Tables"]["sourcing_runs"]["Update"]) => {
    await admin
      .from("sourcing_runs")
      .update({ started_at: startedAt, completed_at: new Date().toISOString(), ...fields })
      .eq("id", runId)
      .eq("organization_id", req.organizationId);
  };

  if (read.errors.length) {
    await finish({ status: "failed", errors: read.errors.map((message) => ({ message })) });
    return { ok: false, error: read.errors.join(" "), runId };
  }
  await admin
    .from("sourcing_runs")
    .update({ status: "running", started_at: startedAt })
    .eq("id", runId)
    .eq("organization_id", req.organizationId);

  const index = await loadIndex(supabase, req.origin);
  const { data: linkedRows } = await supabase
    .from("job_matches")
    .select("candidate_id")
    .eq("job_id", req.jobId);
  if (!index || !linkedRows) {
    await finish({
      status: "failed",
      errors: [{ message: "Existing profiles could not be loaded." }],
    });
    return {
      ok: false,
      error: "Existing profiles could not be loaded; nothing was imported.",
      runId,
    };
  }
  const linked = new Set(linkedRows.map((m) => m.candidate_id));
  const link = async (candidateId: string) => {
    if (linked.has(candidateId)) return true;
    const { error } = await supabase
      .from("job_matches")
      .insert({ job_id: req.jobId, candidate_id: candidateId, stage: "discovered" });
    if (!error || error.code === "23505") linked.add(candidateId);
    return !error || error.code === "23505";
  };

  const results: ResultRow[] = [];
  const collectedAt = new Date().toISOString();
  for (const row of read.rows) {
    if (!row.ok) {
      results.push({
        row_number: row.row,
        result_status: "error",
        candidate_id: null,
        reason: row.error,
      });
      continue;
    }
    const { profile } = row;
    const notes = row.warnings.length ? ` ${row.warnings.join(" ")}` : "";
    const decision = classifyProfile(profile, req.origin, index);

    if (decision.kind === "needs_review") {
      const names = decision.candidates.map((c) => c.fullName).join(", ");
      results.push({
        row_number: row.row,
        result_status: "needs_review",
        candidate_id: decision.candidates[0]!.id,
        reason: `Possible duplicate of ${names} (same name${decision.sameCompany ? " and company" : ""}). Not imported: check the existing profile and add this person manually if it is someone else.${notes}`,
      });
      continue;
    }

    if (decision.kind === "duplicate") {
      if (decision.by === "email") {
        // Same person from a new source: keep the provenance.
        await supabase.from("candidate_sources").upsert(
          {
            candidate_id: decision.candidateId,
            provider: req.origin,
            source_reference: profile.sourceReference,
            collected_at: collectedAt,
            permitted_use: permittedUse(req, runId),
          },
          { onConflict: "organization_id,provider,source_reference", ignoreDuplicates: true },
        );
        addToIndex(
          index,
          {
            id: decision.candidateId,
            fullName: profile.fullName,
            currentCompany: profile.currentCompany,
            email: profile.email,
          },
          { provider: req.origin, sourceReference: profile.sourceReference },
        );
      }
      const wasLinked = linked.has(decision.candidateId);
      const ok = await link(decision.candidateId);
      results.push({
        row_number: row.row,
        result_status: "duplicate",
        candidate_id: decision.candidateId,
        reason: `Already in TalentScope (same ${decision.by === "email" ? "e-mail address" : "source reference"}); no new profile created. ${
          wasLinked
            ? "Already linked to this vacancy."
            : ok
              ? "Linked to this vacancy."
              : "Could not be linked to this vacancy."
        }${notes}`,
      });
      continue;
    }

    const created = await createCandidate(req, runId, profile, collectedAt);
    if ("error" in created) {
      results.push({
        row_number: row.row,
        result_status: "error",
        candidate_id: null,
        reason: created.error,
      });
      continue;
    }
    addToIndex(
      index,
      {
        id: created.id,
        fullName: profile.fullName,
        currentCompany: profile.currentCompany,
        email: profile.email,
      },
      { provider: req.origin, sourceReference: profile.sourceReference },
    );
    const ok = await link(created.id);
    results.push({
      row_number: row.row,
      result_status: "new",
      candidate_id: created.id,
      reason: `New profile created in stage Discovered${ok ? "" : " (could not be linked to the vacancy)"}. Privacy notice still to be sent.${notes}`,
    });
  }

  const count = (s: ResultRow["result_status"]) =>
    results.filter((r) => r.result_status === s).length;
  if (results.length) {
    const { error: resultError } = await admin.from("sourcing_results").insert(
      results.map((r) => ({
        organization_id: req.organizationId,
        sourcing_run_id: runId,
        candidate_id: r.candidate_id,
        result_status: r.result_status,
        row_number: r.row_number,
        reason: r.reason.slice(0, 1000),
      })),
    );
    if (resultError) {
      await finish({ status: "failed", errors: [{ message: "Row results could not be stored." }] });
      return { ok: false, error: "The import ran, but its row log could not be stored.", runId };
    }
  }
  const errorRows = results.filter((r) => r.result_status === "error");
  await finish({
    status: errorRows.length === results.length ? "failed" : "completed",
    profiles_found: results.length - errorRows.length,
    new_profiles: count("new"),
    duplicates_skipped: count("duplicate") + count("needs_review"),
    errors: errorRows.slice(0, 50).map((r) => ({ row: r.row_number, message: r.reason })),
  });
  return { ok: true, runId, alreadyImported: false };
}
