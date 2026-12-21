import type { z } from "zod";

/**
 * Result of a form server action. `fieldErrors` maps form field names to the
 * first validation message, so forms can show errors next to the field.
 */
export type ActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> }
  | null;

export function validationFailure(error: z.ZodError, message = "Check the highlighted fields."): ActionResult {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
  }
  return { ok: false, error: message, fieldErrors };
}

/** Maps common Postgres error codes (RLS, constraints, triggers) to user-facing messages. */
export function databaseErrorMessage(code: string | undefined, fallback = "The change could not be saved."): string {
  switch (code) {
    case "42501":
      return "You are not allowed to make this change.";
    case "23505":
      return "This already exists.";
    case "23503":
      return "A linked record no longer exists.";
    case "23514":
      return "The change breaks a data rule.";
    default:
      return fallback;
  }
}

/** Optional text field: empty strings become null (stored as unknown). */
export function formText(formData: FormData, name: string): string | undefined {
  const value = formData.get(name);
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}
