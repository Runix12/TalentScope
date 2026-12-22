import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { PageHeader } from "@/components/common/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { updateJob } from "@/features/jobs/actions";
import { JobForm } from "@/features/jobs/components/job-form";
import { getJob, listAssignableMembers } from "@/features/jobs/queries.server";
import { getAuthContext } from "@/lib/auth/session.server";
import { hasPermission } from "@/lib/permissions";
import { uuidSchema } from "@/lib/validation/common";

export const metadata: Metadata = { title: "Edit vacancy" };

async function EditJob({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await getAuthContext();
  if (auth.status !== "member" || !hasPermission(auth.profile.role, "jobs:write")) redirect(`/jobs/${id}`);
  if (!uuidSchema.safeParse(id).success) notFound();
  const [job, members] = await Promise.all([getJob(id), listAssignableMembers()]);
  if (!job) notFound();
  return (
    <>
      <PageHeader title={`Edit: ${job.title}`} />
      <Card>
        <CardContent>
          <JobForm
            action={updateJob}
            members={members}
            cancelHref={`/jobs/${job.id}`}
            values={{
              id: job.id,
              title: job.title,
              functionGroup: job.functionGroup,
              department: job.department ?? "",
              description: job.description ?? "",
              region: job.region ?? "",
              location: job.location ?? "",
              languages: job.languages,
              ownerId: job.ownerId ?? "",
            }}
          />
        </CardContent>
      </Card>
    </>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <EditJob params={params} />
    </Suspense>
  );
}
