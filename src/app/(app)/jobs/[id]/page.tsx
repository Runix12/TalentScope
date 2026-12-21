import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Pencil } from "lucide-react";

import { CardHeading } from "@/components/common/card-heading";
import { PageHeader } from "@/components/common/page-header";
import { ActionForm } from "@/components/forms/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { JobIntelligenceCard } from "@/features/job-intelligence/components/job-intelligence-card";
import { getLatestJobAnalysis, isAiAvailable } from "@/features/job-intelligence/queries.server";
import { changeJobStatus, removeRequirement } from "@/features/jobs/actions";
import { JobStatusBadge } from "@/features/jobs/components/job-status-badge";
import { RequirementForm } from "@/features/jobs/components/requirement-form";
import { getJob } from "@/features/jobs/queries.server";
import { getAuthContext } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { LANGUAGE_LABELS, REGION_LABELS, uuidSchema } from "@/lib/validation/common";
import {
  FUNCTION_GROUP_LABELS,
  JOB_STATUS_LABELS,
  JOB_STATUS_TRANSITIONS,
  REQUIREMENT_TYPE_LABELS,
} from "@/lib/validation/job";

export const metadata: Metadata = { title: "Vacancy" };

const STATUS_ACTION_LABELS = {
  draft: "Back to draft",
  open: "Open",
  paused: "Pause",
  closed: "Close",
} as const;

function Unknown() {
  return <span className="text-muted-foreground">Unknown</span>;
}

async function JobDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await getAuthContext();
  if (auth.status !== "member" || !uuidSchema.safeParse(id).success) notFound();
  const [job, analysis] = await Promise.all([getJob(id), getLatestJobAnalysis(id)]);
  if (!job) notFound();
  const canWrite = hasPermission(auth.profile.role, "jobs:write");
  const canImport =
    hasPermission(auth.profile.role, "sourcing:run") &&
    hasPermission(auth.profile.role, "candidates:write");

  return (
    <>
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1 text-sm text-abn-teal-text hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        All vacancies
      </Link>
      <PageHeader
        title={job.title}
        description={`${FUNCTION_GROUP_LABELS[job.functionGroup]}${job.department ? ` · ${job.department}` : ""}`}
        meta={<JobStatusBadge status={job.status} />}
        actions={
          canWrite ? (
            <div className="flex flex-wrap gap-2">
              {JOB_STATUS_TRANSITIONS[job.status].map((to) => (
                <ActionForm
                  key={to}
                  action={changeJobStatus}
                  label={`${STATUS_ACTION_LABELS[to]} vacancy`}
                  className="space-y-1"
                >
                  <input type="hidden" name="id" value={job.id} />
                  <input type="hidden" name="status" value={to} />
                  <Button type="submit" size="sm" variant={to === "open" ? "default" : "outline"}>
                    {to === "open" && job.status === "closed" ? "Reopen" : STATUS_ACTION_LABELS[to]}
                  </Button>
                </ActionForm>
              ))}
              <Button asChild size="sm" variant="ghost">
                <Link href={`/jobs/${job.id}/edit`}>
                  <Pencil aria-hidden="true" />
                  Edit
                </Link>
              </Button>
            </div>
          ) : null
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardHeading>Details</CardHeading>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Status</dt>
              <dd>{JOB_STATUS_LABELS[job.status]}</dd>
              <dt className="text-muted-foreground">Region</dt>
              <dd>{job.region ? REGION_LABELS[job.region] : <Unknown />}</dd>
              <dt className="text-muted-foreground">Location</dt>
              <dd>{job.location ?? <Unknown />}</dd>
              <dt className="text-muted-foreground">Languages</dt>
              <dd>
                {job.languages.length ? (
                  job.languages.map((l) => LANGUAGE_LABELS[l]).join(", ")
                ) : (
                  <Unknown />
                )}
              </dd>
              <dt className="text-muted-foreground">Recruiter</dt>
              <dd>{job.ownerName ?? <span className="text-muted-foreground">Unassigned</span>}</dd>
              <dt className="text-muted-foreground">Created</dt>
              <dd>{formatDate(job.createdAt)}</dd>
              <dt className="text-muted-foreground">Sourcing terms</dt>
              <dd>
                {job.sourcingKeywords.length ? (
                  <>
                    <span className="flex flex-wrap gap-1" aria-label="Approved sourcing keywords">
                      {job.sourcingKeywords.map((k) => (
                        <Badge key={k} variant="secondary" className="font-normal">
                          {k}
                        </Badge>
                      ))}
                    </span>
                    {job.sourcingApprovedAt ? (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        Approved {formatDate(job.sourcingApprovedAt)}
                        {job.sourcingApprovedBy ? ` by ${job.sourcingApprovedBy}` : ""}
                      </span>
                    ) : null}
                  </>
                ) : (
                  <span className="text-muted-foreground">None approved</span>
                )}
              </dd>
            </dl>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <Link href={`/pipeline/${job.id}`} className="text-abn-teal-text hover:underline">
                Open candidate pipeline
              </Link>
              {canImport && job.status !== "closed" ? (
                <Link
                  href={`/sourcing/new?job=${job.id}`}
                  className="text-abn-teal-text hover:underline"
                >
                  Import candidates
                </Link>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardHeading>Requirements</CardHeading>
            <CardDescription>
              Must-have and nice-to-have criteria. A recruiter reviews them before they are used for
              sourcing or matching.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {job.requirements.length === 0 ? (
              <p className="text-sm font-light text-muted-foreground">No requirements yet.</p>
            ) : (
              <ul className="divide-y rounded-md border" aria-label="Requirements">
                {job.requirements.map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Badge
                        variant={r.requirementType === "must" ? "default" : "secondary"}
                        className="font-normal"
                      >
                        {REQUIREMENT_TYPE_LABELS[r.requirementType]}
                      </Badge>
                      <span className="min-w-0">{r.criterion}</span>
                      {r.weight !== null ? (
                        <span className="text-xs text-muted-foreground">weight {r.weight}</span>
                      ) : null}
                    </span>
                    {canWrite ? (
                      <ActionForm
                        action={removeRequirement}
                        label={`Remove requirement ${r.criterion}`}
                      >
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="jobId" value={job.id} />
                        <Button type="submit" size="sm" variant="ghost">
                          Remove
                        </Button>
                      </ActionForm>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {canWrite ? <RequirementForm jobId={job.id} /> : null}
          </CardContent>
        </Card>
      </div>

      <JobIntelligenceCard
        jobId={job.id}
        canWrite={canWrite}
        aiAvailable={isAiAvailable()}
        descriptionLength={job.description?.trim().length ?? 0}
        stored={analysis}
        existingCriteria={job.requirements.map((r) => r.criterion)}
        sourcingKeywords={job.sourcingKeywords}
      />

      {job.description ? (
        <Card>
          <CardHeader>
            <CardHeading>Description</CardHeading>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-line">{job.description}</p>
          </CardContent>
        </Card>
      ) : null}
    </>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <JobDetail params={params} />
    </Suspense>
  );
}
