import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GitCompareArrows } from "lucide-react";

import { CardHeading } from "@/components/common/card-heading";
import { EmptyState } from "@/components/common/empty-state";
import { ModulePlaceholder } from "@/components/common/module-placeholder";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StageBadge } from "@/features/crm/components/stage-badge";
import { HumanReviewNotice } from "@/features/matching/components/human-review-notice";
import { ScoreBadge } from "@/features/matching/components/score-badge";
import { matchingModule } from "@/features/matching/module";
import { listMatchingOverview, type MatchingRow } from "@/features/matching/queries.server";
import { JobStatusBadge } from "@/features/jobs/components/job-status-badge";
import { getAuthContext } from "@/lib/auth/session.server";

export const metadata: Metadata = { title: matchingModule.title };

function Rows({ rows, label, empty }: { rows: MatchingRow[]; label: string; empty?: string }) {
  if (!rows.length) {
    return empty ? <p className="text-sm font-light text-muted-foreground">{empty}</p> : null;
  }
  return (
    <ul className="divide-y rounded-md border" aria-label={label}>
      {rows.map((r) => (
        <li
          key={r.matchId}
          className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
        >
          <span className="min-w-0">
            <Link
              href={`/matching/${r.matchId}`}
              className="text-abn-navy underline-offset-4 hover:underline"
            >
              {r.candidateName}
            </Link>
            {r.headline ? (
              <span className="block text-xs font-light text-muted-foreground">{r.headline}</span>
            ) : null}
          </span>
          <span className="flex items-center gap-2">
            <StageBadge stage={r.stage} />
            {r.assessedAt ? <ScoreBadge score={r.score} /> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

async function Overview() {
  const auth = await getAuthContext();
  if (auth.status !== "member")
    return <ModulePlaceholder module={matchingModule} icon={GitCompareArrows} />;
  const jobs = await listMatchingOverview();
  if (!jobs.length) {
    return (
      <EmptyState icon={GitCompareArrows} title="No open vacancies">
        <p>Open a vacancy and link candidates to it to compare them here.</p>
      </EmptyState>
    );
  }
  return (
    <>
      <HumanReviewNotice />
      {jobs.map((job) => (
        <Card key={job.id}>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <CardHeading>
                <Link href={`/jobs/${job.id}`} className="underline-offset-4 hover:underline">
                  {job.title}
                </Link>
              </CardHeading>
              <JobStatusBadge status={job.status} />
            </div>
            <CardDescription>
              {job.requirementCount === 0
                ? "No approved requirements yet: add them on the vacancy before running an AI match."
                : `${job.requirementCount} approved requirement${job.requirementCount === 1 ? "" : "s"}. Highest score first.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Rows
              rows={job.scored}
              label={`Scored candidates for ${job.title}`}
              empty={
                job.scored.length + job.insufficient.length + job.notAssessed.length === 0
                  ? "No candidates linked yet."
                  : undefined
              }
            />
            {job.insufficient.length ? (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-primary">
                  Insufficient data for a score
                </h3>
                <Rows rows={job.insufficient} label={`Insufficient data for ${job.title}`} />
              </div>
            ) : null}
            {job.notAssessed.length ? (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-primary">Not assessed yet</h3>
                <Rows rows={job.notAssessed} label={`Not assessed for ${job.title}`} />
              </div>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </>
  );
}

export default function Page() {
  return (
    <>
      <PageHeader title={matchingModule.title} description={matchingModule.summary} />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Overview />
      </Suspense>
    </>
  );
}
