import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { PageHeader } from "@/components/common/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { updateCandidate } from "@/features/candidates/actions";
import { CandidateForm } from "@/features/candidates/components/candidate-form";
import { getCandidate } from "@/features/candidates/queries.server";
import { getAuthContext } from "@/lib/auth/session.server";
import { hasPermission } from "@/lib/permissions";
import { uuidSchema } from "@/lib/validation/common";

export const metadata: Metadata = { title: "Edit candidate" };

async function EditCandidate({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await getAuthContext();
  if (auth.status !== "member" || !hasPermission(auth.profile.role, "candidates:write")) redirect(`/candidates/${id}`);
  if (!uuidSchema.safeParse(id).success) notFound();
  const c = await getCandidate(id);
  if (!c) notFound();
  return (
    <>
      <PageHeader title={`Edit: ${c.fullName}`} />
      <Card>
        <CardContent>
          <CandidateForm
            action={updateCandidate}
            cancelHref={`/candidates/${c.id}`}
            values={{
              id: c.id,
              fullName: c.fullName,
              headline: c.headline ?? "",
              currentCompany: c.currentCompany ?? "",
              location: c.location ?? "",
              region: c.region ?? "",
              email: c.email ?? "",
              phone: c.phone ?? "",
              languages: c.languages,
              profileUrl: c.profileUrl ?? "",
              profileSummary: c.profileSummary ?? "",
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
      <EditCandidate params={params} />
    </Suspense>
  );
}
