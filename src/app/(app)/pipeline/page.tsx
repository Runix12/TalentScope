import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SquareKanban, UserCheck } from "lucide-react";

import { CardHeading } from "@/components/common/card-heading";
import { EmptyState } from "@/components/common/empty-state";
import { ModulePlaceholder } from "@/components/common/module-placeholder";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { pipelineModule } from "@/features/crm/module";
import { listPipelineJobs } from "@/features/crm/queries.server";
import { JobStatusBadge } from "@/features/jobs/components/job-status-badge";
import { getAuthContext } from "@/lib/auth/session.server";
import {
  ACTIVE_PIPELINE_STAGES,
  PIPELINE_STAGES,
  RECRUITER_DECISION_STAGES,
} from "@/lib/validation/pipeline";

export const metadata: Metadata = { title: pipelineModule.title };

function StageLegend() {
  return (
    <Card>
      <CardHeader>
        <CardHeading>Recruitment stages</CardHeading>
        <CardDescription>
          Each candidate has a stage per vacancy. Stages marked with{" "}
          <UserCheck aria-label="recruiter decision" className="inline size-3.5 text-abn-navy" />{" "}
          can only be set by a recruiter, never by AI or automation.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {PIPELINE_STAGES.map((stage, index) => (
            <li key={stage.id} className="rounded-md border bg-white p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-heading text-sm font-semibold text-abn-navy">
                  {index + 1}. {stage.label}
                </span>
                {RECRUITER_DECISION_STAGES.has(stage.id) ? (
                  <UserCheck
                    aria-label="Recruiter decision"
                    className="size-4 shrink-0 text-abn-navy"
                  />
                ) : null}
              </div>
              <p className="mt-1 text-xs font-light text-muted-foreground">{stage.description}</p>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

async function PipelineOverview() {
  const auth = await getAuthContext();
  if (auth.status !== "member")
    return <ModulePlaceholder module={pipelineModule} icon={SquareKanban} />;
  const jobs = await listPipelineJobs();

  if (jobs.length === 0) {
    return (
      <EmptyState icon={SquareKanban} title="No active vacancies">
        <p>Create or reopen a vacancy, then link candidates to it from their profile.</p>
      </EmptyState>
    );
  }
  return (
    <Card className="py-0">
      <Table aria-label="Pipeline per vacancy">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-6">Vacancy</TableHead>
            <TableHead>Status</TableHead>
            {ACTIVE_PIPELINE_STAGES.map((s) => (
              <TableHead key={s.id} className="text-right">
                {s.label}
              </TableHead>
            ))}
            <TableHead className="pr-6 text-right">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {jobs.map((job) => (
            <TableRow key={job.id}>
              <TableCell className="pl-6">
                <Link
                  href={`/pipeline/${job.id}`}
                  className="font-normal text-abn-navy underline-offset-4 hover:underline"
                >
                  {job.title}
                </Link>
              </TableCell>
              <TableCell>
                <JobStatusBadge status={job.status} />
              </TableCell>
              {ACTIVE_PIPELINE_STAGES.map((s) => (
                <TableCell key={s.id} className="text-right tabular-nums">
                  {job.counts[s.id] ?? <span className="text-muted-foreground">0</span>}
                </TableCell>
              ))}
              <TableCell className="pr-6 text-right tabular-nums">{job.total}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

export default function PipelinePage() {
  return (
    <>
      <PageHeader title={pipelineModule.title} description={pipelineModule.summary} />
      <Suspense fallback={<Skeleton className="h-48 w-full" />}>
        <PipelineOverview />
      </Suspense>
      <StageLegend />
    </>
  );
}
