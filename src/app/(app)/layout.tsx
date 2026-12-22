import type { ReactNode } from "react";
import { Suspense } from "react";

import { AppShell, type ShellUser } from "@/components/layout/app-shell";
import { SkipLink } from "@/components/layout/skip-link";
import { requireMember } from "@/lib/auth/session.server";
import { ROLE_LABELS } from "@/lib/permissions";

/**
 * Every page in this group requires an active member (when Supabase is configured).
 * The check runs per request on the server; RLS enforces the same in the database.
 */
async function AuthenticatedShell({ children }: { children: ReactNode }) {
  const profile = await requireMember();
  const user: ShellUser | null = profile
    ? {
        name: profile.fullName ?? profile.email,
        email: profile.email,
        roleLabel: ROLE_LABELS[profile.role],
        organizationName: profile.organizationName,
      }
    : null;
  return <AppShell user={user}>{children}</AppShell>;
}

function ShellLoading() {
  return (
    <div role="status" className="flex min-h-svh items-center justify-center bg-background text-sm text-muted-foreground">
      Loading TalentScope…
    </div>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {/* Outside the Suspense boundary so it is in the first HTML and always the first Tab stop. */}
      <SkipLink />
      <Suspense fallback={<ShellLoading />}>
        <AuthenticatedShell>{children}</AuthenticatedShell>
      </Suspense>
    </>
  );
}
