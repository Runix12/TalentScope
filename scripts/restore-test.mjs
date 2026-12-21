#!/usr/bin/env node
/**
 * Backup and restore test (blueprint §11, production readiness).
 *
 * 1. Dumps the database (schema "public" with its data, custom format).
 * 2. Restores the dump into a fresh scratch database.
 * 3. Compares row counts of every public table and checks that row-level
 *    security is still enabled on each, then drops the scratch database.
 *
 * Default target: the LOCAL Supabase stack (runs pg_dump/pg_restore inside its
 * database container, so client and server versions always match).
 * For a hosted project, run the same steps against a restored copy (Supabase
 * backup restore or PITR into a new project), never against production itself;
 * see docs/operations/backup-and-restore.md.
 */
import { execFileSync } from "node:child_process";

const CONTAINER = process.env.RESTORE_TEST_CONTAINER ?? "supabase_db_TalentScope";
const SOURCE_DB = "postgres";
// Supabase's own superuser: restoring the platform schemas (auth, realtime, ...) needs it.
const SUPERUSER = "supabase_admin";
const SCRATCH_DB = `restore_test_${Date.now()}`;
const DUMP = `/tmp/${SCRATCH_DB}.dump`;

function inContainer(args, input) {
  return execFileSync("docker", ["exec", "-i", CONTAINER, ...args], {
    encoding: "utf8",
    input,
    stdio: ["pipe", "pipe", "pipe"],
  });
}
const psql = (db, sql) =>
  inContainer(["psql", "-U", SUPERUSER, "-d", db, "-qAt", "-v", "ON_ERROR_STOP=1", "-c", sql]);

const TABLES_SQL = `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' order by 1`;

function counts(db) {
  const tables = psql(db, TABLES_SQL).trim().split("\n").filter(Boolean);
  const out = {};
  for (const t of tables) out[t] = Number(psql(db, `select count(*) from public."${t}"`).trim());
  return out;
}

let created = false;
try {
  const before = counts(SOURCE_DB);
  console.log(
    `Source: ${Object.keys(before).length} tables, ${Object.values(before).reduce((a, b) => a + b, 0)} rows.`,
  );

  inContainer(["pg_dump", "-U", SUPERUSER, "-d", SOURCE_DB, "-Fc", "--no-owner", "-f", DUMP]);
  psql(SOURCE_DB, `create database ${SCRATCH_DB}`);
  created = true;
  // The dump references Supabase roles, schemas and extensions; recreate the
  // full database (all schemas), as a real restore into a new project would.
  inContainer([
    "pg_restore",
    "-U",
    SUPERUSER,
    "-d",
    SCRATCH_DB,
    "--no-owner",
    "--exit-on-error",
    DUMP,
  ]);

  const after = counts(SCRATCH_DB);
  const problems = [];
  for (const [table, n] of Object.entries(before)) {
    if (after[table] !== n)
      problems.push(`${table}: ${n} rows before, ${after[table] ?? "missing"} after`);
  }
  const noRls = psql(
    SCRATCH_DB,
    `select string_agg(c.relname, ', ') from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
  ).trim();
  if (noRls) problems.push(`row-level security missing after restore on: ${noRls}`);

  if (problems.length) {
    console.error("Restore test FAILED:\n- " + problems.join("\n- "));
    process.exitCode = 1;
  } else {
    console.log(
      `Restore test passed: ${Object.keys(after).length} tables restored with identical row counts and RLS enabled.`,
    );
  }
} catch (error) {
  console.error(
    "Restore test FAILED:",
    error instanceof Error ? error.message.split("\n").slice(0, 5).join("\n") : error,
  );
  process.exitCode = 1;
} finally {
  if (created) psql(SOURCE_DB, `drop database if exists ${SCRATCH_DB} with (force)`);
  try {
    inContainer(["rm", "-f", DUMP]);
  } catch {
    // ignore
  }
}
