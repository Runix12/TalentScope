import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { PageHeader } from "@/components/common/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { createJob } from "@/features/jobs/actions";
import { JobForm } from "@/features/jobs/components/job-form";
import { listAssignableMembers } from "@/features/jobs/queries.server";
import { getAuthContext } from "@/lib/auth/session.server";
import { hasPermission } from "@/lib/permissions";

export const metadata: Metadata = { title: "New vacancy" };

async function NewJob() {
  const auth = await getAuthContext();
  if (auth.status !== "member" || !hasPermission(auth.profile.role, "jobs:write")) redirect("/jobs");
  const members = await listAssignableMembers();
  return (
    <JobForm
      action={createJob}
      members={members}
      cancelHref="/jobs"
      values={{
        title: "",
        functionGroup: "",
        department: "",
        description: "",
        region: "",
        location: "",
        languages: [],
        ownerId: auth.profile.role === "viewer" ? "" : auth.profile.id,
      }}
    />
  );
}

export default function Page() {
  return (
    <>
      <PageHeader
        title="New vacancy"
        description="Starts as a draft. Open it when the requirements are reviewed. Leave fields empty when they are not known yet."
      />
      <Card>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <NewJob />
          </Suspense>
        </CardContent>
      </Card>
    </>
  );
}
