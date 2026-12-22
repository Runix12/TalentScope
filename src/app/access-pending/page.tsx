import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthFrame } from "@/components/auth/auth-frame";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { checkInvitationAgain, signOut } from "@/lib/auth/actions";
import { getAuthContext } from "@/lib/auth/session.server";

export const metadata: Metadata = { title: "Access pending" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function AccessPendingContent({ searchParams }: { searchParams: SearchParams }) {
  const auth = await getAuthContext();
  if (auth.status === "demo" || auth.status === "member") redirect("/dashboard");
  if (auth.status === "signed_out") redirect("/sign-in");

  const { checked } = await searchParams;
  const deactivated = auth.reason === "deactivated";

  return (
    <>
      <p className="text-center text-sm">
        {deactivated ? (
          <>Access for <strong className="font-semibold">{auth.user.email ?? "this account"}</strong> has been deactivated.</>
        ) : (
          <>
            <strong className="font-semibold">{auth.user.email ?? "This account"}</strong> has not been invited to
            TalentScope yet. Ask a TalentScope admin to send you an invitation, then check again.
          </>
        )}
      </p>
      {checked && !deactivated ? (
        <p role="status" className="text-center text-sm text-abn-teal-text">No invitation found yet.</p>
      ) : null}
      <div className="flex flex-col gap-2 sm:flex-row">
        {!deactivated ? (
          <form action={checkInvitationAgain} className="flex-1">
            <Button type="submit" className="w-full">Check again</Button>
          </form>
        ) : null}
        <form action={signOut} className="flex-1">
          <Button type="submit" variant="outline" className="w-full">Sign out</Button>
        </form>
      </div>
    </>
  );
}

export default function AccessPendingPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AuthFrame title="No access yet">
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <AccessPendingContent searchParams={searchParams} />
      </Suspense>
    </AuthFrame>
  );
}
