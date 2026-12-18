/**
 * Role-based permissions (blueprint §2.1). This is the application-level policy
 * used by server code. From Phase 2 the same rules are enforced in the database
 * with Supabase RLS; UI checks are convenience only and never a security boundary.
 */
export const ROLES = ["admin", "recruiter", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  "workspace:manage",
  "users:manage",
  "integrations:manage",
  "retention:manage",
  "jobs:read",
  "jobs:write",
  "candidates:read",
  "candidates:write",
  "pipeline:update",
  "activities:write",
  "sourcing:run",
  "reports:read",
  "audit:read",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  admin: PERMISSIONS,
  recruiter: [
    "jobs:read",
    "jobs:write",
    "candidates:read",
    "candidates:write",
    "pipeline:update",
    "activities:write",
    "sourcing:run",
    "reports:read",
  ],
  viewer: ["jobs:read", "candidates:read", "reports:read"],
};

export function hasPermission(role: Role | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function permissionsFor(role: Role): readonly Permission[] {
  return ROLE_PERMISSIONS[role];
}

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  recruiter: "Recruiter",
  viewer: "Viewer",
};
