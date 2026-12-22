import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { CardHeading } from "@/components/common/card-heading";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ImportForm } from "@/features/sourcing/components/import-form";
import { listImportableJobs } from "@/features/sourcing/queries.server";
import { getAuthContext } from "@/lib/auth/session.server";
import { hasPermission } from "@/lib/permissions";
import { uuidSchema } from "@/lib/validation/common";

export const metadata: Metadata = { title: "Import candidates" };

async function NewImport({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  const auth = await getAuthContext();
  if (
    auth.status !== "member" ||
    !hasPermission(auth.profile.role, "sourcing:run") ||
    !hasPermission(auth.profile.role, "candidates:write")
  ) {
    redirect("/sourcing");
  }
  const { job } = await searchParams;
  const jobs = await listImportableJobs();
  const defaultJobId =
    job && uuidSchema.safeParse(job).success && jobs.some((j) => j.id === job) ? job : null;
  if (!jobs.length) {
    return (
      <p className="text-sm font-light text-muted-foreground">
        There is no vacancy to import for.{" "}
        <Link href="/jobs/new" className="text-abn-teal-text hover:underline">
          Create a vacancy
        </Link>{" "}
        first.
      </p>
    );
  }
  return <ImportForm jobs={jobs} defaultJobId={defaultJobId} />;
}

export default function Page({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  return (
    <>
      <PageHeader
        title="Import candidates"
        description="A controlled import for one vacancy. Every row is logged; known people are not created twice."
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <Card className="lg:col-span-2">
          <CardContent>
            <Suspense fallback={<Skeleton className="h-96 w-full" />}>
              <NewImport searchParams={searchParams} />
            </Suspense>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardHeading>File format</CardHeading>
            <CardDescription>
              Column names may be in English, Dutch or French. Only these columns are read; any
              other column is ignored and not stored.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <ul className="list-disc space-y-1 pl-5 font-light">
              <li>
                <strong className="font-semibold">Name</strong> (required): Full name, or First name
                and Last name
              </li>
              <li>E-mail, Phone, Title, Company, Location</li>
              <li>Region: Flanders, Brussels or Wallonia (any language)</li>
              <li>Languages and Skills: separated by commas</li>
              <li>Profile URL (https), Reference (ID in the source system)</li>
            </ul>
            <a
              href="/templates/candidate-import.csv"
              download
              className="inline-block text-abn-teal-text hover:underline"
            >
              Download the template
            </a>
            <p className="text-xs font-light text-muted-foreground">
              New profiles start in stage Discovered with the privacy notice marked as not yet sent:
              inform imported people within one month (GDPR art. 14).
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
