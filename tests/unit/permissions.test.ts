import { describe, expect, it } from "vitest";

import { PERMISSIONS, hasPermission } from "@/lib/permissions";

describe("permissions", () => {
  it("grants admins every permission", () => {
    for (const permission of PERMISSIONS) expect(hasPermission("admin", permission)).toBe(true);
  });

  it("keeps viewers read-only", () => {
    const allowed = PERMISSIONS.filter((p) => hasPermission("viewer", p));
    expect(allowed.every((p) => p.endsWith(":read"))).toBe(true);
    expect(hasPermission("viewer", "audit:read")).toBe(false);
  });

  it("does not let recruiters manage workspace, users or integrations", () => {
    expect(hasPermission("recruiter", "workspace:manage")).toBe(false);
    expect(hasPermission("recruiter", "users:manage")).toBe(false);
    expect(hasPermission("recruiter", "integrations:manage")).toBe(false);
    expect(hasPermission("recruiter", "sourcing:run")).toBe(true);
  });

  it("denies everything without a role", () => {
    expect(hasPermission(null, "jobs:read")).toBe(false);
    expect(hasPermission(undefined, "jobs:read")).toBe(false);
  });
});
