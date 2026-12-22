import Link from "next/link";

import { CardHeading } from "@/components/common/card-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import {
  ActivityForm,
  ConsentEventButton,
  ConsentForm,
  LinkJobForm,
  StageForm,
  TaskForm,
  TaskStatusButton,
} from "@/features/crm/components/crm-forms";
import { StageBadge } from "@/features/crm/components/stage-badge";
import { getCandidateCrm } from "@/features/crm/queries.server";
import { listAssignableMembers } from "@/features/jobs/queries.server";
import { formatDate, formatDateTime } from "@/lib/format";
import { hasPermission, type Role } from "@/lib/permissions";
import {
  ACTIVITY_TYPE_LABELS,
  CONTACT_ACTIVITY_TYPES,
  LEGAL_BASIS_LABELS,
  NOTICE_STATUS_LABELS,
  TASK_STATUS_LABELS,
  brusselsToday,
} from "@/lib/validation/crm";
import { PIPELINE_STAGES } from "@/lib/validation/pipeline";

const stageLabel = (id: string) => PIPELINE_STAGES.find((s) => s.id === id)?.label ?? id;

/** Pipeline, activities, tasks and GDPR records on a candidate profile. */
export async function CandidateCrm({
  candidateId,
  candidateName,
  role,
}: {
  candidateId: string;
  candidateName: string;
  role: Role;
}) {
  const canMove = hasPermission(role, "pipeline:update");
  const canLog = hasPermission(role, "activities:write");
  const canPrivacy = hasPermission(role, "candidates:write");
  const [crm, members] = await Promise.all([
    getCandidateCrm(candidateId),
    canLog ? listAssignableMembers() : [],
  ]);
  const matchOptions = crm.matches.map((m) => ({ id: m.id, label: m.jobTitle }));
  const today = brusselsToday();
  const objected = crm.consent.some((c) => c.objectionAt || c.withdrawalAt);

  return (
    <>
      <Card>
        <CardHeader>
          <CardHeading>Vacancies and pipeline</CardHeading>
          <CardDescription>
            The stage is kept per vacancy. Stage changes are always a recruiter decision and are
            kept in the history.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {crm.matches.length === 0 ? (
            <p className="text-sm font-light text-muted-foreground">Not linked to a vacancy yet.</p>
          ) : (
            <ul className="divide-y rounded-md border" aria-label="Linked vacancies">
              {crm.matches.map((m) => (
                <li
                  key={m.id}
                  className="grid gap-3 p-3 text-sm md:grid-cols-[1fr_minmax(16rem,22rem)]"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/pipeline/${m.jobId}`}
                        className="font-normal text-abn-teal-text hover:underline"
                      >
                        {m.jobTitle}
                      </Link>
                      <StageBadge stage={m.stage} />
                      {m.jobStatus === "closed" ? (
                        <Badge variant="secondary">Vacancy closed</Badge>
                      ) : null}
                      <Link
                        href={`/matching/${m.id}`}
                        className="text-xs text-abn-teal-text hover:underline"
                        aria-label={`Match assessment for ${m.jobTitle}`}
                      >
                        Match assessment
                      </Link>
                    </div>
                    <p className="text-xs font-light text-muted-foreground">
                      Since {formatDate(m.stageChangedAt)}
                    </p>
                    <details className="text-xs">
                      <summary className="cursor-pointer text-muted-foreground">
                        Stage history ({m.history.length})
                      </summary>
                      <ol className="mt-2 space-y-1" aria-label={`Stage history for ${m.jobTitle}`}>
                        {m.history.map((e) => (
                          <li key={e.id}>
                            {formatDateTime(e.createdAt)} ·{" "}
                            {e.fromStage ? `${stageLabel(e.fromStage)} → ` : "Linked in "}
                            {stageLabel(e.toStage)} · {e.actorName}
                          </li>
                        ))}
                      </ol>
                    </details>
                  </div>
                  {canMove ? (
                    <StageForm
                      matchId={m.id}
                      current={m.stage}
                      subject={`${candidateName} – ${m.jobTitle}`}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {canMove ? <LinkJobForm candidateId={candidateId} jobs={crm.linkableJobs} /> : null}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardHeading>Activities</CardHeading>
            <CardDescription>Notes and contact moments, newest first.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {canLog ? <ActivityForm candidateId={candidateId} matches={matchOptions} /> : null}
            {crm.activities.length === 0 ? (
              <p className="text-sm font-light text-muted-foreground">No activities yet.</p>
            ) : (
              <ol className="space-y-3" aria-label="Activities">
                {crm.activities.map((a) => (
                  <li key={a.id} className="rounded-md border p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-normal">{ACTIVITY_TYPE_LABELS[a.type]}</span>
                      {CONTACT_ACTIVITY_TYPES.has(a.type) ? (
                        <Badge variant="secondary" className="font-normal">
                          Contact
                        </Badge>
                      ) : null}
                      <span className="text-xs font-light text-muted-foreground">
                        {formatDate(a.occurredAt)} · {a.authorName}
                        {a.jobTitle ? ` · ${a.jobTitle}` : ""}
                      </span>
                    </div>
                    {a.notes ? <p className="mt-1 whitespace-pre-line">{a.notes}</p> : null}
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardHeading>Tasks</CardHeading>
            <CardDescription>Follow-ups for this candidate.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {canLog ? (
              <TaskForm candidateId={candidateId} matches={matchOptions} members={members} />
            ) : null}
            {crm.tasks.length === 0 ? (
              <p className="text-sm font-light text-muted-foreground">No tasks.</p>
            ) : (
              <ul className="divide-y rounded-md border" aria-label="Tasks">
                {crm.tasks.map((t) => {
                  const overdue = t.status === "open" && t.dueDate !== null && t.dueDate < today;
                  return (
                    <li key={t.id} className="flex items-start justify-between gap-2 p-3 text-sm">
                      <span className="min-w-0">
                        <span
                          className={
                            t.status === "open"
                              ? "block"
                              : "block text-muted-foreground line-through"
                          }
                        >
                          {t.description}
                        </span>
                        <span className="block text-xs font-light text-muted-foreground">
                          {TASK_STATUS_LABELS[t.status]}
                          {t.dueDate ? (
                            <span className={overdue ? "text-destructive" : undefined}>
                              {" "}
                              · due {formatDate(t.dueDate)}
                              {overdue ? " (overdue)" : ""}
                            </span>
                          ) : null}
                          {" · "}
                          {t.assigneeName ?? "Unassigned"}
                          {t.jobTitle ? ` · ${t.jobTitle}` : ""}
                        </span>
                      </span>
                      {canLog ? (
                        t.status === "open" ? (
                          <TaskStatusButton
                            id={t.id}
                            candidateId={candidateId}
                            status="done"
                            label="Done"
                            subject={t.description}
                          />
                        ) : (
                          <TaskStatusButton
                            id={t.id}
                            candidateId={candidateId}
                            status="open"
                            label="Reopen"
                            subject={t.description}
                          />
                        )
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardHeading>Privacy and legal basis</CardHeading>
          <CardDescription>
            Why TalentScope may process this profile (GDPR), whether the candidate was informed, and
            any objection or withdrawal.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {objected ? (
            <p
              role="note"
              className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
            >
              The candidate objected or withdrew consent. Do not contact them for that purpose and
              review whether the profile must be deleted.
            </p>
          ) : null}
          {crm.consent.length === 0 ? (
            <p className="text-sm font-light text-muted-foreground">
              Unknown — no legal basis recorded yet.
            </p>
          ) : (
            <ul className="divide-y rounded-md border" aria-label="Privacy records">
              {crm.consent.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-wrap items-start justify-between gap-3 p-3 text-sm"
                >
                  <span className="min-w-0">
                    <span className="block">{c.purpose}</span>
                    <span className="block text-xs font-light text-muted-foreground">
                      {LEGAL_BASIS_LABELS[c.legalBasis]} · {NOTICE_STATUS_LABELS[c.noticeStatus]}
                      {c.noticeSentAt ? ` on ${formatDate(c.noticeSentAt)}` : ""}
                      {c.informationSource ? ` · source: ${c.informationSource}` : ""}
                    </span>
                    {c.objectionAt ? (
                      <span className="block text-xs text-destructive">
                        Objection on {formatDate(c.objectionAt)}
                      </span>
                    ) : null}
                    {c.withdrawalAt ? (
                      <span className="block text-xs text-destructive">
                        Consent withdrawn on {formatDate(c.withdrawalAt)}
                      </span>
                    ) : null}
                  </span>
                  {canPrivacy ? (
                    <span className="flex flex-wrap gap-1">
                      {c.noticeStatus === "not_sent" ? (
                        <ConsentEventButton
                          id={c.id}
                          candidateId={candidateId}
                          event="notice_sent"
                        />
                      ) : null}
                      {!c.objectionAt ? (
                        <ConsentEventButton id={c.id} candidateId={candidateId} event="objection" />
                      ) : null}
                      {c.legalBasis === "consent" && !c.withdrawalAt ? (
                        <ConsentEventButton
                          id={c.id}
                          candidateId={candidateId}
                          event="withdrawal"
                        />
                      ) : null}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {canPrivacy ? <ConsentForm candidateId={candidateId} /> : null}
        </CardContent>
      </Card>
    </>
  );
}
