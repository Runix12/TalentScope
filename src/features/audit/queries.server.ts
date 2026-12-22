import "server-only";

import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export const AUDIT_PAGE_SIZE = 50;

/** Tables and actions that appear in the audit log, with readable labels. */
export const AUDIT_ENTITIES: Record<string, string> = {
  candidates: "Candidate",
  candidate_sources: "Candidate source",
  job_matches: "Candidate–vacancy match",
  jobs: "Vacancy",
  job_requirements: "Vacancy requirement",
  tasks: "Task",
  consent_records: "Privacy record",
  ai_assessments: "AI assessment",
  sourcing_runs: "Sourcing run",
  automation_runs: "Automation run",
  automation_settings: "Automation settings",
  profiles: "User",
  invitations: "Invitation",
  organizations: "Organization",
};

export const AUDIT_ACTIONS: Record<string, string> = {
  insert: "Created",
  update: "Changed",
  delete: "Deleted",
  export: "Data exported",
  undo_import: "Import undone",
};

export const auditFilterSchema = z.object({
  entity: z
    .enum(Object.keys(AUDIT_ENTITIES) as [string, ...string[]])
    .optional()
    .catch(undefined),
  action: z
    .enum(Object.keys(AUDIT_ACTIONS) as [string, ...string[]])
    .optional()
    .catch(undefined),
  before: z.coerce.number().int().positive().optional().catch(undefined),
});
export type AuditFilters = z.infer<typeof auditFilterSchema>;

export interface AuditEntry {
  id: number;
  createdAt: string;
  actor: string;
  action: string;
  entityType: string;
  entityId: string | null;
  /** Changed column names or counts; never personal data values. */
  details: string | null;
}

function describe(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object") return null;
  const m = metadata as Record<string, unknown>;
  if (Array.isArray(m.changed_columns)) return `Fields: ${m.changed_columns.join(", ")}`;
  const parts = Object.entries(m)
    .filter(([, v]) => typeof v === "string" || typeof v === "number")
    .map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`);
  return parts.length ? parts.join(" · ") : null;
}

/** Audit entries of the signed-in admin's organization (RLS: audit:read), newest first. */
export async function listAuditEntries(
  filters: AuditFilters,
): Promise<{ entries: AuditEntry[]; nextBefore: number | null } | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  let query = supabase
    .from("audit_logs")
    .select("id, created_at, actor_id, actor_type, action, entity_type, entity_id, metadata")
    .order("id", { ascending: false })
    .limit(AUDIT_PAGE_SIZE + 1);
  if (filters.entity) query = query.eq("entity_type", filters.entity);
  if (filters.action) query = query.eq("action", filters.action);
  if (filters.before) query = query.lt("id", filters.before);
  const { data, error } = await query;
  if (error) return null;

  const page = data.slice(0, AUDIT_PAGE_SIZE);
  const actorIds = [
    ...new Set(page.map((r) => r.actor_id).filter((id): id is string => id !== null)),
  ];
  const { data: people } = actorIds.length
    ? await supabase.from("profiles").select("id, full_name, email").in("id", actorIds)
    : { data: [] as { id: string; full_name: string | null; email: string }[] };
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name ?? p.email]));

  return {
    entries: page.map((r) => ({
      id: r.id,
      createdAt: r.created_at,
      actor:
        r.actor_type === "system"
          ? "System (server or automation)"
          : r.actor_id
            ? (names.get(r.actor_id) ?? "Former user")
            : "Unknown",
      action: r.action,
      entityType: r.entity_type,
      entityId: r.entity_id,
      details: describe(r.metadata),
    })),
    nextBefore: data.length > AUDIT_PAGE_SIZE ? page[page.length - 1].id : null,
  };
}
