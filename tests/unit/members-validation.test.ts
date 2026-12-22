import { describe, expect, it } from "vitest";

import {
  changeRoleSchema,
  inviteMemberSchema,
  memberErrorMessage,
  setActiveSchema,
} from "@/lib/validation/members";

const id = "6f1c1b3e-2a4d-4c8e-9f00-0123456789ab";

describe("member management validation", () => {
  it("normalizes invited e-mail addresses", () => {
    expect(inviteMemberSchema.parse({ email: "  New.Person@Example.COM ", role: "viewer" })).toEqual({
      email: "new.person@example.com",
      role: "viewer",
    });
  });

  it("rejects invalid e-mail addresses and unknown roles", () => {
    expect(inviteMemberSchema.safeParse({ email: "not-an-email", role: "viewer" }).success).toBe(false);
    expect(inviteMemberSchema.safeParse({ email: "a@example.com", role: "owner" }).success).toBe(false);
    expect(changeRoleSchema.safeParse({ profileId: id, role: "superadmin" }).success).toBe(false);
  });

  it("requires a uuid profile id", () => {
    expect(changeRoleSchema.safeParse({ profileId: "1 or 1=1", role: "admin" }).success).toBe(false);
  });

  it("parses the active flag strictly", () => {
    expect(setActiveSchema.parse({ profileId: id, active: "false" }).active).toBe(false);
    expect(setActiveSchema.parse({ profileId: id, active: "true" }).active).toBe(true);
    expect(setActiveSchema.safeParse({ profileId: id, active: "yes" }).success).toBe(false);
  });

  it("maps database errors to clear messages", () => {
    expect(memberErrorMessage("23514")).toMatch(/at least one active admin/);
    expect(memberErrorMessage("23505")).toMatch(/already an open invitation/);
    expect(memberErrorMessage("42501")).toMatch(/not allowed/);
    expect(memberErrorMessage("XX000", "fallback")).toBe("fallback");
  });
});

describe("retention period validation", () => {
  it("accepts whole months between 1 and 60", async () => {
    const { retentionSchema } = await import("@/lib/validation/members");
    expect(retentionSchema.parse({ months: "6" }).months).toBe(6);
    for (const bad of ["0", "61", "2.5", "six", ""]) {
      expect(retentionSchema.safeParse({ months: bad }).success, bad).toBe(false);
    }
  });
});
