import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { PageHeader } from "@/components/common/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { createCandidate } from "@/features/candidates/actions";
import { CandidateForm } from "@/features/candidates/components/candidate-form";
import { getAuthContext } from "@/lib/auth/session.server";
import { hasPermission } from "@/lib/permissions";

export const metadata: Metadata = { title: "New candidate" };

async function NewCandidate() {
  const auth = await getAuthContext();
  if (auth.status !== "member" || !hasPermission(auth.profile.role, "candidates:write")) redirect("/candidates");
  return (
    <CandidateForm
      action={createCandidate}
      cancelHref="/candidates"
      values={{
        fullName: "",
        headline: "",
        currentCompany: "",
        location: "",
        region: "",
        email: "",
        phone: "",
        languages: [],
        profileUrl: "",
        profileSummary: "",
      }}
    />
  );
}

export default function Page() {
  return (
    <>
      <PageHeader title="New candidate" description="Manual entry. The source and date are recorded with the profile." />
      <Card>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <NewCandidate />
          </Suspense>
        </CardContent>
      </Card>
    </>
  );
}
