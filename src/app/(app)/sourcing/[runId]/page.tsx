import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";

import { CardHeading } from "@/components/common/card-heading";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  RESULT_LABELS,
  ResultStatusBadge,
  RunStatusBadge,
} from "@/features/sourcing/components/run-status-badge";
import { UndoImportForm } from "@/features/sourcing/components/undo-import-form";
import { getRun, type ResultStatus } from "@/features/sourcing/queries.server";
import { getAuthContext } from "@/lib/auth/session.server";
import { formatDateTime } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { uuidSchema } from "@/lib/validation/common";

export const metadata: Metadata = { title: "Sourcing run" };

const ORDER: ResultStatus[] = ["needs_review", "error", "new", "duplicate", "updated", "skipped"];

async function RunDetail({
  params,
  searchParams,
}: {
  params: Promise<{ runId: string }>;
  searchParams: Promise<{ already?: string }>;
}) {
  const [{ runId }, { already }] = await Promise.all([params, searchParams]);
  const auth = await getAuthContext();
  if (auth.status !== "member" || !uuidSchema.safeParse(runId).success) notFound();
  const run = await getRun(runId);
  if (!run) notFound();
  const counts = ORDER.map(
    (s) => [s, run.results.filter((r) => r.status === s).length] as const,
  ).filter(([, n]) => n > 0);

  return (
    <>
      <Link
        href="/sourcing"
        className="inline-flex items-center gap-1 text-sm text-abn-teal-text hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        All sourcing runs
      </Link>
      <PageHeader
        title={run.fileName ?? "Sourcing run"}
        description={`Import for ${run.jobTitle}`}
        meta={<RunStatusBadge status={run.status} />}
      />
      {already ? (
        <p role="status" className="rounded-md border border-abn-steel bg-white px-3 py-2 text-sm">
          This file was already imported for this vacancy. Nothing was imported again.
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardHeading>Run</CardHeading>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Vacancy</dt>
              <dd>
                <Link
                  href={`/pipeline/${run.jobId}`}
                  className="text-abn-teal-text hover:underline"
                >
                  {run.jobTitle}
                </Link>
              </dd>
              <dt className="text-muted-foreground">Origin</dt>
              <dd>{run.originLabel ?? run.source}</dd>
              {run.note ? (
                <>
                  <dt className="text-muted-foreground">Note</dt>
                  <dd>{run.note}</dd>
                </>
              ) : null}
              <dt className="text-muted-foreground">Started by</dt>
              <dd>{run.createdByName ?? "Unknown"}</dd>
              <dt className="text-muted-foreground">Created</dt>
              <dd>{formatDateTime(run.createdAt)}</dd>
              <dt className="text-muted-foreground">Finished</dt>
              <dd>{run.completedAt ? formatDateTime(run.completedAt) : "Not finished"}</dd>
              <dt className="text-muted-foreground">Columns read</dt>
              <dd>{run.columns.length ? run.columns.join(", ") : "None"}</dd>
            </dl>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardHeading>Outcome</CardHeading>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="flex flex-wrap gap-6 text-sm" aria-label="Run counts">
              <div>
                <dt className="text-muted-foreground">Rows read</dt>
                <dd className="font-heading text-2xl text-primary tabular-nums">
                  {run.profilesFound}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">New profiles</dt>
                <dd className="font-heading text-2xl text-primary tabular-nums">
                  {run.newProfiles}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Known or to review</dt>
                <dd className="font-heading text-2xl text-primary tabular-nums">
                  {run.duplicatesSkipped}
                </dd>
              </div>
            </dl>
            {counts.length ? (
              <p className="text-sm font-light">
                {counts.map(([s, n]) => `${RESULT_LABELS[s]}: ${n}`).join(" · ")}
              </p>
            ) : null}
            {run.status === "failed" && run.errors.length ? (
              <ul role="alert" className="list-disc pl-5 text-sm text-destructive">
                {run.errors
                  .filter((e) => e.row === undefined)
                  .map((e) => (
                    <li key={e.message}>{e.message}</li>
                  ))}
              </ul>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {run.results.length ? (
        <Card>
          <CardHeader>
            <CardHeading>Rows</CardHeading>
          </CardHeader>
          <CardContent>
            <ul className="divide-y rounded-md border" aria-label="Row results">
              {[...run.results]
                .sort(
                  (a, b) =>
                    ORDER.indexOf(a.status) - ORDER.indexOf(b.status) ||
                    (a.rowNumber ?? 0) - (b.rowNumber ?? 0),
                )
                .map((r) => (
                  <li key={r.id} className="flex flex-wrap items-start gap-3 p-3 text-sm">
                    <span className="w-14 shrink-0 text-xs text-muted-foreground tabular-nums">
                      Row {r.rowNumber ?? "?"}
                    </span>
                    <ResultStatusBadge status={r.status} />
                    <span className="min-w-0 flex-1 space-y-0.5">
                      {r.candidateId && r.candidateName ? (
                        <Link
                          href={`/candidates/${r.candidateId}`}
                          className="block text-abn-navy hover:underline"
                        >
                          {r.candidateName}
                        </Link>
                      ) : null}
                      {r.reason ? (
                        <span className="block text-xs font-light">{r.reason}</span>
                      ) : null}
                    </span>
                  </li>
                ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {hasPermission(auth.profile.role, "retention:manage") && run.newProfiles > 0 ? (
        <UndoImportForm runId={run.id} />
      ) : null}
    </>
  );
}

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ runId: string }>;
  searchParams: Promise<{ already?: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <RunDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}
