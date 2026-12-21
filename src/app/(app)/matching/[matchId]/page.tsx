import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Sparkles, TriangleAlert } from "lucide-react";

import { CardHeading } from "@/components/common/card-heading";
import { PageHeader } from "@/components/common/page-header";
import { ActionForm } from "@/components/forms/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StageBadge } from "@/features/crm/components/stage-badge";
import { isAiAvailable } from "@/features/job-intelligence/queries.server";
import { runMatchAssessment } from "@/features/matching/actions";
import { HumanReviewNotice } from "@/features/matching/components/human-review-notice";
import { ScoreBadge } from "@/features/matching/components/score-badge";
import { getMatchDetail } from "@/features/matching/queries.server";
import type { CandidateField, CriterionRating } from "@/lib/ai/schemas";
import { getAuthContext } from "@/lib/auth/session.server";
import { formatDateTime } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { uuidSchema } from "@/lib/validation/common";
import { REQUIREMENT_TYPE_LABELS } from "@/lib/validation/job";

export const metadata: Metadata = { title: "Match assessment" };

const RATING_LABELS: Record<CriterionRating, string> = {
  strong: "Strong evidence",
  partial: "Partial evidence",
  weak: "Weak evidence",
  no_evidence: "Unknown",
};

const REQUIREMENT_STATUS_LABELS = {
  met: "Met",
  partially_met: "Partially met",
  not_met: "Not met",
  unknown: "Unknown",
} as const;

const FIELD_LABELS: Record<CandidateField, string> = {
  headline: "Headline",
  currentCompany: "Current employer",
  location: "Location",
  region: "Region",
  languages: "Languages",
  experience: "Work experience",
  education: "Education",
  skills: "Skills",
  summary: "Profile summary",
};

function Quote({ field, quote }: { field: CandidateField; quote: string }) {
  return (
    <span className="block border-l-2 border-abn-pale-teal pl-2 text-xs font-light">
      <span className="text-muted-foreground">{FIELD_LABELS[field]}: </span>
      <q className="italic">{quote}</q>
    </span>
  );
}

async function MatchDetail({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const auth = await getAuthContext();
  if (auth.status !== "member" || !uuidSchema.safeParse(matchId).success) notFound();
  const detail = await getMatchDetail(matchId);
  if (!detail) notFound();
  const { match, assessments } = detail;
  const latest = assessments[0];
  const canRun = hasPermission(auth.profile.role, "pipeline:update");
  const aiAvailable = isAiAvailable();
  const hasRequirements = match.job.requirements.length > 0;
  const current = latest ? latest.inputHash === detail.currentHash : false;

  let blocker: string | null = null;
  if (!aiAvailable) blocker = "AI matching is not configured on this server.";
  else if (!hasRequirements)
    blocker = "The vacancy has no approved requirements yet. Add them on the vacancy first.";

  return (
    <>
      <Link
        href="/matching"
        className="inline-flex items-center gap-1 text-sm text-abn-teal-text hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Matching overview
      </Link>
      <PageHeader
        title={`${match.candidateName} – ${match.job.title}`}
        description="AI match assessment for recruiter review"
        meta={<StageBadge stage={match.stage} />}
        actions={
          canRun && aiAvailable && hasRequirements ? (
            <ActionForm action={runMatchAssessment} label="Run AI match assessment">
              <input type="hidden" name="matchId" value={match.id} />
              <Button type="submit" size="sm" variant={latest ? "outline" : "default"}>
                <Sparkles aria-hidden="true" />
                {latest ? "Assess again" : "Run AI match"}
              </Button>
            </ActionForm>
          ) : null
        }
      />
      <div className="flex flex-wrap gap-4 text-sm">
        <Link
          href={`/candidates/${match.candidateId}`}
          className="text-abn-teal-text hover:underline"
        >
          Candidate profile
        </Link>
        <Link href={`/jobs/${match.job.id}`} className="text-abn-teal-text hover:underline">
          Vacancy
        </Link>
        <Link href={`/pipeline/${match.job.id}`} className="text-abn-teal-text hover:underline">
          Pipeline
        </Link>
      </div>
      <HumanReviewNotice />
      {blocker ? <p className="text-sm font-light text-muted-foreground">{blocker}</p> : null}

      {!latest ? (
        <Card>
          <CardContent>
            <p className="text-sm font-light text-muted-foreground">
              This match has not been assessed yet.
              {canRun ? "" : " A recruiter can run the assessment."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-3">
                <CardHeading>Assessment</CardHeading>
                <ScoreBadge score={latest.output.score.score} />
                <Badge variant="outline" className="font-normal">
                  {latest.output.score.confidence} confidence
                </Badge>
              </div>
              <CardDescription>
                Assessed {formatDateTime(latest.createdAt)}
                {latest.createdByName ? ` by ${latest.createdByName}` : ""} · evidence for{" "}
                {Math.round(latest.output.score.coverage * 100)}% of the weighted criteria · score{" "}
                {latest.output.score.version} · model {latest.model} · prompt {latest.promptVersion}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!current ? (
                <p
                  role="note"
                  className="flex items-center gap-2 rounded-md border border-abn-steel bg-muted px-3 py-2 text-sm"
                >
                  <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
                  The profile or vacancy changed since this assessment. Assess again before relying
                  on it.
                </p>
              ) : null}
              {latest.output.score.score === null ? (
                <p className="text-sm">
                  The profile contains too little evidence for a score. This is not a mismatch: add
                  the missing information or review the profile yourself.
                </p>
              ) : null}
              <p className="text-sm whitespace-pre-line">{latest.output.explanation}</p>
              {latest.output.droppedQuotes > 0 ? (
                <p className="text-xs text-muted-foreground">
                  {latest.output.droppedQuotes} AI quote
                  {latest.output.droppedQuotes === 1 ? " was" : "s were"} not found in the profile
                  and ignored.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardHeading>Criteria</CardHeading>
              <CardDescription>
                Weighted criteria (blueprint §6.3). Criteria without evidence are left out of the
                score.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="divide-y rounded-md border" aria-label="Criteria">
                {latest.output.criteria.map((c) => (
                  <li key={c.id} className="space-y-2 p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-heading font-semibold text-primary">
                        {c.label}{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          weight {c.weight}
                        </span>
                      </span>
                      <Badge
                        variant={c.rating === "no_evidence" ? "outline" : "secondary"}
                        className="font-normal"
                      >
                        {RATING_LABELS[c.rating]}
                      </Badge>
                    </div>
                    {c.evidence.map((e) => (
                      <Quote key={`${e.field}-${e.quote}`} field={e.field} quote={e.quote} />
                    ))}
                    {c.downgraded ? (
                      <p className="text-xs text-muted-foreground">
                        The AI claimed evidence that is not in the profile; treated as unknown.
                      </p>
                    ) : null}
                    {c.gaps.length ? (
                      <p className="text-xs">
                        <span className="font-semibold">Possible gaps: </span>
                        {c.gaps.join("; ")}
                      </p>
                    ) : null}
                    {c.unknowns.length ? (
                      <p className="text-xs text-muted-foreground">
                        <span className="font-semibold">Unknown: </span>
                        {c.unknowns.join("; ")}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardHeading>Requirements</CardHeading>
              <CardDescription>
                The vacancy&apos;s approved requirements at the time of the assessment.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="divide-y rounded-md border" aria-label="Requirement coverage">
                {latest.output.requirementTexts.map((r) => {
                  const result = latest.output.requirements.find((x) => x.requirementId === r.id);
                  const status = result?.status ?? "unknown";
                  return (
                    <li key={r.id} className="space-y-1 p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <Badge
                            variant={r.type === "must" ? "default" : "secondary"}
                            className="font-normal"
                          >
                            {REQUIREMENT_TYPE_LABELS[r.type]}
                          </Badge>
                          {r.criterion}
                        </span>
                        <Badge variant="outline" className="font-normal">
                          {REQUIREMENT_STATUS_LABELS[status]}
                        </Badge>
                      </div>
                      {result?.field && result.quote ? (
                        <Quote field={result.field} quote={result.quote} />
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>

          {assessments.length > 1 ? (
            <Card>
              <CardHeader>
                <CardHeading>Earlier assessments</CardHeading>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1 text-sm" aria-label="Earlier assessments">
                  {assessments.slice(1).map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center gap-2">
                      <span>{formatDateTime(a.createdAt)}</span>
                      <ScoreBadge score={a.output.score.score} />
                      <span className="text-xs text-muted-foreground">
                        {a.model} · {a.promptVersion}
                        {a.createdByName ? ` · ${a.createdByName}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
      {detail.reviewedAt ? (
        <p className="text-xs text-muted-foreground">
          Reviewed by {detail.reviewedByName ?? "a recruiter"} on{" "}
          {formatDateTime(detail.reviewedAt)}.
        </p>
      ) : null}
    </>
  );
}

export default function Page({ params }: { params: Promise<{ matchId: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <MatchDetail params={params} />
    </Suspense>
  );
}
