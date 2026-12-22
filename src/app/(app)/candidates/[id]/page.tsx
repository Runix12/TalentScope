import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ArrowLeft, Download, Pencil } from "lucide-react";

import { CardHeading } from "@/components/common/card-heading";
import { PageHeader } from "@/components/common/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DeleteCandidateForm,
  EducationForm,
  ExperienceForm,
  SkillForm,
} from "@/features/candidates/components/profile-forms";
import { RemoveItemButton } from "@/features/candidates/components/remove-item-button";
import { getCandidate } from "@/features/candidates/queries.server";
import { CandidateCrm } from "@/features/crm/components/candidate-crm";
import { getAuthContext } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { VERIFICATION_LABELS, providerLabel } from "@/lib/validation/candidate";
import { LANGUAGE_LABELS, REGION_LABELS, uuidSchema } from "@/lib/validation/common";

export const metadata: Metadata = { title: "Candidate" };

function Unknown() {
  return <span className="text-muted-foreground">Unknown</span>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  );
}

function period(start: string | null, end: string | null) {
  if (!start && !end) return "Dates unknown";
  return `${start ? formatDate(start) : "?"} – ${end ? formatDate(end) : "present"}`;
}

async function CandidateProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await getAuthContext();
  if (auth.status !== "member" || !uuidSchema.safeParse(id).success) notFound();
  const c = await getCandidate(id);
  if (!c) notFound();
  const canWrite = hasPermission(auth.profile.role, "candidates:write");
  const canExport = hasPermission(auth.profile.role, "retention:manage");
  const sourceName = (sourceId: string | null) => {
    if (!sourceId) return "Entered by a recruiter";
    const s = c.sources.find((x) => x.id === sourceId);
    return s ? `From ${providerLabel(s.provider)}` : "Source removed";
  };

  return (
    <>
      <Link
        href="/candidates"
        className="inline-flex items-center gap-1 text-sm text-abn-teal-text hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        All candidates
      </Link>
      <PageHeader
        title={c.fullName}
        description={[c.headline, c.currentCompany].filter(Boolean).join(" · ") || undefined}
        meta={
          c.retention.expired ? <Badge variant="destructive">Retention date passed</Badge> : null
        }
        actions={
          canWrite ? (
            <Button asChild size="sm" variant="outline">
              <Link href={`/candidates/${c.id}/edit`}>
                <Pencil aria-hidden="true" />
                Edit
              </Link>
            </Button>
          ) : null
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardHeading>Contact and profile</CardHeading>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <Row label="E-mail">
                {c.email ? (
                  <a className="text-abn-teal-text hover:underline" href={`mailto:${c.email}`}>
                    {c.email}
                  </a>
                ) : (
                  <Unknown />
                )}
              </Row>
              <Row label="Phone">
                {c.phone ? (
                  <a
                    className="text-abn-teal-text hover:underline"
                    href={`tel:${c.phone.replace(/[^+0-9]/g, "")}`}
                  >
                    {c.phone}
                  </a>
                ) : (
                  <Unknown />
                )}
              </Row>
              <Row label="Region">{c.region ? REGION_LABELS[c.region] : <Unknown />}</Row>
              <Row label="Location">{c.location ?? <Unknown />}</Row>
              <Row label="Languages">
                {c.languages.length ? (
                  c.languages.map((l) => LANGUAGE_LABELS[l]).join(", ")
                ) : (
                  <Unknown />
                )}
              </Row>
              <Row label="Profile link">
                {c.profileUrl ? (
                  <a
                    className="text-abn-teal-text hover:underline"
                    href={c.profileUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                  >
                    Open link
                  </a>
                ) : (
                  <Unknown />
                )}
              </Row>
            </dl>
            {c.profileSummary ? (
              <p className="mt-4 text-sm whitespace-pre-line">{c.profileSummary}</p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardHeading>Sources</CardHeading>
            <CardDescription>
              Where this profile comes from and when it was collected.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {c.sources.length === 0 ? (
              <p className="text-sm text-destructive">No source recorded.</p>
            ) : (
              <ul className="space-y-3 text-sm" aria-label="Sources">
                {c.sources.map((s) => (
                  <li key={s.id}>
                    <span className="block font-normal">{providerLabel(s.provider)}</span>
                    <span className="block text-xs font-light text-muted-foreground">
                      Collected {formatDate(s.collectedAt)}
                      {s.lastCheckedAt ? ` · checked ${formatDate(s.lastCheckedAt)}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardHeading>Data retention</CardHeading>
            <CardDescription>
              Kept until the retention period after the last contact ends.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <Row label="Last contact">
                {c.retention.lastContactAt ? formatDate(c.retention.lastContactAt) : <Unknown />}
              </Row>
              <Row label="Keep until">
                {c.retention.expiresAt ? (
                  <span className={c.retention.expired ? "text-destructive" : undefined}>
                    {formatDate(c.retention.expiresAt)}
                  </span>
                ) : (
                  <Unknown />
                )}
              </Row>
            </dl>
            {c.retention.expired ? (
              <p className="text-sm text-destructive">
                The retention date has passed. Delete the record, or record a new contact if the
                candidate agreed to stay in the database.
              </p>
            ) : null}
            {canExport ? (
              <div className="space-y-1">
                <a
                  href={`/api/candidates/${c.id}/export`}
                  download
                  className="inline-flex items-center gap-1.5 text-sm text-abn-navy underline underline-offset-4"
                >
                  <Download aria-hidden="true" className="size-4" />
                  Export all data (access request)
                </a>
                <p className="text-xs font-light text-muted-foreground">
                  JSON file for a data subject access request. Each export is recorded in the audit
                  log.
                </p>
              </div>
            ) : null}
            {canWrite ? <DeleteCandidateForm candidateId={c.id} fullName={c.fullName} /> : null}
          </CardContent>
        </Card>
      </div>

      <CandidateCrm candidateId={c.id} candidateName={c.fullName} role={auth.profile.role} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardHeading>Work experience</CardHeading>
          </CardHeader>
          <CardContent className="space-y-4">
            {c.experience.length === 0 ? (
              <p className="text-sm font-light text-muted-foreground">
                Unknown — nothing recorded yet.
              </p>
            ) : (
              <ul className="divide-y rounded-md border" aria-label="Work experience">
                {c.experience.map((e) => (
                  <li key={e.id} className="flex items-start justify-between gap-2 p-3 text-sm">
                    <span className="min-w-0">
                      <span className="block">
                        {e.title ?? "Title unknown"}
                        {e.employer ? ` · ${e.employer}` : ""}
                      </span>
                      <span className="block text-xs font-light text-muted-foreground">
                        {period(e.startDate, e.endDate)} · {sourceName(e.sourceId)}
                      </span>
                    </span>
                    {canWrite ? (
                      <RemoveItemButton
                        id={e.id}
                        candidateId={c.id}
                        kind="candidate_experience"
                        label={`experience ${e.title ?? e.employer ?? ""}`}
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {canWrite ? <ExperienceForm candidateId={c.id} /> : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardHeading>Education</CardHeading>
          </CardHeader>
          <CardContent className="space-y-4">
            {c.education.length === 0 ? (
              <p className="text-sm font-light text-muted-foreground">
                Unknown — nothing recorded yet.
              </p>
            ) : (
              <ul className="divide-y rounded-md border" aria-label="Education">
                {c.education.map((e) => (
                  <li key={e.id} className="flex items-start justify-between gap-2 p-3 text-sm">
                    <span className="min-w-0">
                      <span className="block">
                        {e.qualification ?? "Qualification unknown"}
                        {e.field ? `, ${e.field}` : ""}
                        {e.institution ? ` · ${e.institution}` : ""}
                      </span>
                      <span className="block text-xs font-light text-muted-foreground">
                        {period(e.startDate, e.endDate)} · {sourceName(e.sourceId)}
                      </span>
                    </span>
                    {canWrite ? (
                      <RemoveItemButton
                        id={e.id}
                        candidateId={c.id}
                        kind="candidate_education"
                        label={`education ${e.qualification ?? e.institution ?? ""}`}
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {canWrite ? <EducationForm candidateId={c.id} /> : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardHeading>Skills</CardHeading>
          <CardDescription>
            Each skill keeps its evidence and verification state; nothing is inferred automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {c.skills.length === 0 ? (
            <p className="text-sm font-light text-muted-foreground">
              Unknown — nothing recorded yet.
            </p>
          ) : (
            <ul className="divide-y rounded-md border" aria-label="Skills">
              {c.skills.map((s) => (
                <li key={s.id} className="flex items-start justify-between gap-2 p-3 text-sm">
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      {s.skill}
                      <Badge variant="secondary" className="font-normal">
                        {VERIFICATION_LABELS[s.verificationState]}
                      </Badge>
                    </span>
                    <span className="block text-xs font-light text-muted-foreground">
                      {s.evidence ? `Evidence: ${s.evidence}` : "No evidence recorded"} ·{" "}
                      {sourceName(s.sourceId)}
                    </span>
                  </span>
                  {canWrite ? (
                    <RemoveItemButton
                      id={s.id}
                      candidateId={c.id}
                      kind="candidate_skills"
                      label={`skill ${s.skill}`}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {canWrite ? <SkillForm candidateId={c.id} /> : null}
        </CardContent>
      </Card>

      <p className="text-xs font-light text-muted-foreground">
        Created {formatDate(c.createdAt)} · last updated {formatDate(c.updatedAt)}
      </p>
    </>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <CandidateProfile params={params} />
    </Suspense>
  );
}
