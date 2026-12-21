import { z } from "zod";

import { ROLES } from "@/lib/permissions";
import { uuidSchema } from "@/lib/validation/common";

export const roleSchema = z.enum(ROLES);

export const inviteMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ message: "Enter a valid e-mail address." }).max(254)),
  role: roleSchema,
});

export const changeRoleSchema = z.object({ profileId: uuidSchema, role: roleSchema });
export const setActiveSchema = z.object({
  profileId: uuidSchema,
  active: z.enum(["true", "false"]).transform((value) => value === "true"),
});
export const revokeInvitationSchema = z.object({ invitationId: uuidSchema });

export type ActionResult = { ok: true; message: string } | { ok: false; error: string } | null;

/** Maps database errors from RLS, triggers and constraints to user-facing messages. */
export function memberErrorMessage(code: string | undefined, fallback = "The change could not be saved."): string {
  switch (code) {
    case "23505":
      return "There is already an open invitation for this e-mail address.";
    case "23514":
      return "The organization must keep at least one active admin.";
    case "42501":
      return "You are not allowed to make this change.";
    default:
      return fallback;
  }
}

export const retentionSchema = z.object({
  months: z.coerce
    .number({ message: "Enter a number of months." })
    .int("Enter a whole number of months.")
    .min(1, "The retention period is at least 1 month.")
    .max(60, "The retention period is at most 60 months."),
});
