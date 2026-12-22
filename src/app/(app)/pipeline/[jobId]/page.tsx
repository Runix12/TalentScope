import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ListChecks } from "lucide-react";

import { PageHeader } from "@/components/common/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { StageForm } from "@/features/crm/components/crm-forms";
import { ScoreBadge } from "@/features/matching/components/score-badge";
import { StageBadge } from "@/features/crm/components/stage-badge";
import { getJobPipeline, type PipelineCard } from "@/features/crm/queries.server";
import { JobStatusBadge } from "@/features/jobs/components/job-status-badge";
import { getAuthContext } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { uuidSchema } from "@/lib/validation/common";
import { ACTIVE_PIPELINE_STAGES, CLOSED_PIPELINE_STAGES } from "@/lib/validation/pipeline";

export const metadata: Metadata = { title: "Vacancy pipeline" };

function CandidateCard({
  card,
  canMove,
  jobTitle,
}: {
  card: PipelineCard;
  canMove: boolean;
  jobTitle: string;
}) {
  return (
    <li className="space-y-2 rounded-md border bg-white p-3 text-sm shadow-xs">
      <div className="min-w-0">
        <Link
          href={`/candidates/${card.candidateId}`}
          className="block font-normal text-abn-navy hover:underline"
        >
          {card.candidateName}
        </Link>
        <span className="block truncate text-xs font-light text-muted-foreground">
          {card.currentCompany ?? "Employer unknown"}
        </span>
        <span className="block text-xs font-light text-muted-foreground">
          Since {formatDate(card.stageChangedAt)}
          {card.openTasks ? (
            <span className="inline-flex items-center gap-0.5">
              {" · "}
              <ListChecks aria-hidden="true" className="size-3" />
              {card.openTasks} open {card.openTasks === 1 ? "task" : "tasks"}
            </span>
          ) : null}
        </span>
        <span className="flex items-center gap-2 text-xs">
          {card.score !== null ? <ScoreBadge score={card.score} /> : null}
          <Link
            href={`/matching/${card.matchId}`}
            className="text-abn-teal-text hover:underline"
            aria-label={`Match assessment for ${card.candidateName}`}
          >
            Match assessment
          </Link>
        </span>
      </div>
      {canMove ? (
        <StageForm
          matchId={card.matchId}
          current={card.stage}
          subject={`${card.candidateName} – ${jobTitle}`}
          compact
        />
      ) : null}
    </li>
  );
}

async function Board({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  const auth = await getAuthContext();
  if (auth.status !== "member" || !uuidSchema.safeParse(jobId).success) notFound();
  const pipeline = await getJobPipeline(jobId);
  if (!pipeline) notFound();
  const canMove = hasPermission(auth.profile.role, "pipeline:update");
  const { job, cards } = pipeline;
  const closed = cards.filter((c) => CLOSED_PIPELINE_STAGES.some((s) => s.id === c.stage));

  return (
    <>
      <Link
        href="/pipeline"
        className="inline-flex items-center gap-1 text-sm text-abn-teal-text hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        All pipelines
      </Link>
      <PageHeader
        title={job.title}
        description="Candidates per stage. Link candidates from their profile; every stage change is a recruiter decision."
        meta={<JobStatusBadge status={job.status} />}
        actions={
          <Link href={`/jobs/${job.id}`} className="text-sm text-abn-teal-text hover:underline">
            Vacancy details
          </Link>
        }
      />

      {cards.length === 0 ? (
        <p className="rounded-md border border-dashed bg-white p-6 text-center text-sm font-light text-muted-foreground">
          No candidates linked yet. Open a candidate profile and choose “Link to a vacancy”.
        </p>
      ) : null}

      <div className="overflow-x-auto pb-2">
        <div className="grid auto-cols-[minmax(15rem,1fr)] grid-flow-col gap-3">
          {ACTIVE_PIPELINE_STAGES.map((stage) => {
            const inStage = cards.filter((c) => c.stage === stage.id);
            return (
              <section
                key={stage.id}
                aria-labelledby={`col-${stage.id}`}
                className="rounded-lg bg-secondary/60 p-2"
              >
                <h2
                  id={`col-${stage.id}`}
                  className="flex items-center justify-between px-1 pb-2 font-heading text-sm font-semibold text-abn-navy"
                >
                  {stage.label}
                  <span className="text-xs font-normal text-muted-foreground tabular-nums">
                    {inStage.length}
                  </span>
                </h2>
                <ul className="space-y-2" aria-label={`${stage.label} candidates`}>
                  {inStage.map((card) => (
                    <CandidateCard
                      key={card.matchId}
                      card={card}
                      canMove={canMove}
                      jobTitle={job.title}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>

      {closed.length ? (
        <section aria-labelledby="closed-outcomes" className="space-y-2">
          <h2 id="closed-outcomes" className="font-heading text-sm font-semibold text-abn-navy">
            Closed outcomes ({closed.length})
          </h2>
          <ul className="divide-y rounded-md border bg-white" aria-label="Closed outcomes">
            {closed.map((card) => (
              <li
                key={card.matchId}
                className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/candidates/${card.candidateId}`}
                    className="text-abn-navy hover:underline"
                  >
                    {card.candidateName}
                  </Link>
                  <StageBadge stage={card.stage} />
                  <span className="text-xs font-light text-muted-foreground">
                    since {formatDate(card.stageChangedAt)}
                  </span>
                </span>
                {canMove ? (
                  <div className="w-full sm:w-80">
                    <StageForm
                      matchId={card.matchId}
                      current={card.stage}
                      subject={`${card.candidateName} – ${job.title}`}
                      compact
                    />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

export default function Page({ params }: { params: Promise<{ jobId: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Board params={params} />
    </Suspense>
  );
}
