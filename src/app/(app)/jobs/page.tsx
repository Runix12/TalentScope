import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BriefcaseBusiness, Plus } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { ListFilters } from "@/components/common/list-filters";
import { ModulePlaceholder } from "@/components/common/module-placeholder";
import { PageHeader } from "@/components/common/page-header";
import { selectClassName } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { JobStatusBadge } from "@/features/jobs/components/job-status-badge";
import { jobsModule } from "@/features/jobs/module";
import { listJobs } from "@/features/jobs/queries.server";
import { getAuthContext } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { REGION_LABELS } from "@/lib/validation/common";
import { FUNCTION_GROUP_LABELS, JOB_STATUS_LABELS, jobStatusSchema } from "@/lib/validation/job";

export const metadata: Metadata = { title: jobsModule.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function JobsContent({ searchParams }: { searchParams: SearchParams }) {
  const auth = await getAuthContext();
  if (auth.status !== "member") return <ModulePlaceholder module={jobsModule} icon={BriefcaseBusiness} />;

  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const status = jobStatusSchema.safeParse(params.status);
  const jobs = await listJobs({ q: q || undefined, status: status.success ? status.data : undefined });
  const canWrite = hasPermission(auth.profile.role, "jobs:write");
  const filtered = Boolean(q) || status.success;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <ListFilters label="Filter vacancies" q={q} placeholder="Search by job title">
          <div>
            <label htmlFor="status" className="sr-only">
              Status
            </label>
            <select id="status" name="status" defaultValue={status.success ? status.data : ""} className={`${selectClassName} w-40`}>
              <option value="">All statuses</option>
              {Object.entries(JOB_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </ListFilters>
        {canWrite ? (
          <Button asChild>
            <Link href="/jobs/new">
              <Plus aria-hidden="true" />
              New vacancy
            </Link>
          </Button>
        ) : null}
      </div>

      {jobs.length === 0 ? (
        <EmptyState icon={BriefcaseBusiness} title={filtered ? "No vacancies match these filters" : "No vacancies yet"}>
          {filtered ? (
            <p>Change the search or status filter.</p>
          ) : (
            <p>{canWrite ? "Create the first vacancy to start sourcing and tracking candidates." : "Recruiters create vacancies here."}</p>
          )}
        </EmptyState>
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-6">Vacancy</TableHead>
                <TableHead>Region</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Recruiter</TableHead>
                <TableHead className="text-right">Candidates</TableHead>
                <TableHead className="pr-6 text-right">Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.map((job) => (
                <TableRow key={job.id}>
                  <TableCell className="pl-6">
                    <Link href={`/jobs/${job.id}`} className="font-normal text-abn-navy underline-offset-4 hover:underline">
                      {job.title}
                    </Link>
                    <span className="block text-xs font-light text-muted-foreground">{FUNCTION_GROUP_LABELS[job.functionGroup]}</span>
                  </TableCell>
                  <TableCell>
                    {job.region ? REGION_LABELS[job.region] : <span className="text-muted-foreground">Not specified</span>}
                    {job.location ? <span className="block text-xs font-light text-muted-foreground">{job.location}</span> : null}
                  </TableCell>
                  <TableCell>
                    <JobStatusBadge status={job.status} />
                  </TableCell>
                  <TableCell>{job.ownerName ?? <span className="text-muted-foreground">Unassigned</span>}</TableCell>
                  <TableCell className="text-right tabular-nums">{job.candidateCount}</TableCell>
                  <TableCell className="pr-6 text-right text-sm text-muted-foreground">{formatDate(job.updatedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </>
  );
}

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader title={jobsModule.title} description={jobsModule.summary} />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <JobsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}
