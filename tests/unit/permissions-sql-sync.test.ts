import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { PERMISSIONS, ROLES, permissionsFor } from "@/lib/permissions";
import { PIPELINE_STAGES, RECRUITER_DECISION_STAGES } from "@/lib/validation/pipeline";

// The database enforces the same rules as the app. These tests read the SQL
// migrations and fail when the two definitions drift apart.
const migrationsDir = join(process.cwd(), "supabase", "migrations");
const tenancySql = readFileSync(join(migrationsDir, "20261218100000_tenancy_and_access.sql"), "utf8");
const recruitmentSql = readFileSync(join(migrationsDir, "20261218100100_recruitment_core.sql"), "utf8");

function quotedValues(fragment: string): string[] {
  return [...fragment.matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

function functionBody(sql: string, name: string): string {
  const start = sql.indexOf(`function ${name}(`);
  expect(start, `${name} not found`).toBeGreaterThan(-1);
  const bodyStart = sql.indexOf("$$", start);
  const bodyEnd = sql.indexOf("$$", bodyStart + 2);
  return sql.slice(bodyStart + 2, bodyEnd);
}

describe("SQL and TypeScript permissions stay in sync", () => {
  const body = functionBody(tenancySql, "private.role_has_permission");

  it.each(ROLES)("role %s has the same permissions in SQL", (role) => {
    const match = body.match(new RegExp(`when '${role}' then permission = any \\(array\\[([^\\]]*)\\]`));
    expect(match, `no SQL branch for ${role}`).not.toBeNull();
    expect(new Set(quotedValues(match![1]))).toEqual(new Set(permissionsFor(role)));
  });

  it("the SQL enum app_role matches ROLES", () => {
    const match = tenancySql.match(/create type public\.app_role as enum \(([^)]*)\)/);
    expect(quotedValues(match![1])).toEqual([...ROLES]);
  });

  it("SQL only grants known permissions", () => {
    for (const value of quotedValues(body).filter((v) => v.includes(":"))) {
      expect(PERMISSIONS).toContain(value);
    }
  });
});

describe("SQL and TypeScript pipeline stages stay in sync", () => {
  it("the SQL enum pipeline_stage matches PIPELINE_STAGES in order", () => {
    const match = recruitmentSql.match(/create type public\.pipeline_stage as enum \(([^)]*)\)/);
    expect(quotedValues(match![1])).toEqual(PIPELINE_STAGES.map((s) => s.id));
  });

  it("the database guard protects exactly the recruiter decision stages", () => {
    const body = functionBody(recruitmentSql, "private.is_recruiter_decision_stage");
    expect(new Set(quotedValues(body))).toEqual(new Set(RECRUITER_DECISION_STAGES));
  });
});
