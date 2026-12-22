"use client";

import { useState, type ReactNode } from "react";

import { ActionForm } from "@/components/forms/action-form";
import { Field, fieldProps, selectClassName, textareaClassName } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  addConsentRecord,
  changeStage,
  createTask,
  linkCandidateToJob,
  logActivity,
  recordConsentEvent,
  setTaskStatus,
} from "@/features/crm/actions";
import type { ActionResult } from "@/lib/actions";
import {
  ACTIVITY_TYPE_LABELS,
  INITIAL_STAGES,
  LEGAL_BASIS_LABELS,
  NOTICE_STATUS_LABELS,
  activityTypeSchema,
  brusselsToday,
  legalBasisSchema,
  noticeStatusSchema,
  type ConsentEvent,
  type TaskStatus,
} from "@/lib/validation/crm";
import {
  PIPELINE_STAGES,
  RECRUITER_DECISION_STAGES,
  type PipelineStage,
} from "@/lib/validation/pipeline";

type Option = { id: string; label: string };

function Feedback({ state }: { state: ActionResult }) {
  if (!state) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={state.ok ? "text-xs text-abn-teal-text" : "text-xs text-destructive"}
    >
      {state.ok ? state.message : state.error}
    </p>
  );
}

const fieldError = (state: ActionResult, name: string) =>
  state && !state.ok ? state.fieldErrors?.[name] : undefined;

/** Collapsible panel so long profiles stay readable until a recruiter adds something. */
export function AddPanel({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        {label}
      </Button>
    );
  }
  return <div className="rounded-md border bg-muted/40 p-3">{children}</div>;
}

const stageLabel = (id: string) => PIPELINE_STAGES.find((s) => s.id === id)?.label ?? id;

// ---------------------------------------------------------------------------
// Pipeline
// ---------------------------------------------------------------------------

/** Explicit recruiter action to move one candidate–vacancy match. */
export function StageForm({
  matchId,
  current,
  subject,
  compact = false,
}: {
  matchId: string;
  current: PipelineStage;
  /** Who/what is being moved, for the accessible form name. */
  subject: string;
  compact?: boolean;
}) {
  const id = `stage-${matchId}`;
  return (
    <ActionForm action={changeStage} label={`Change stage for ${subject}`} className="space-y-2">
      {(state) => (
        <>
          <input type="hidden" name="matchId" value={matchId} />
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-40 flex-1 space-y-1">
              <label htmlFor={id} className={compact ? "sr-only" : "text-xs text-muted-foreground"}>
                Move to stage
              </label>
              {/* Remount after a successful change so the select shows the stored stage. */}
              <select
                key={current}
                id={id}
                name="stage"
                defaultValue={current}
                className={selectClassName}
              >
                {PIPELINE_STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                    {RECRUITER_DECISION_STAGES.has(s.id) ? " (recruiter decision)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" size="sm" variant="outline">
              Move
            </Button>
          </div>
          {compact ? null : (
            <div className="space-y-1">
              <label htmlFor={`${id}-note`} className="text-xs text-muted-foreground">
                Reason or note (optional)
              </label>
              <Input id={`${id}-note`} name="note" maxLength={2000} />
            </div>
          )}
          <Feedback state={state} />
        </>
      )}
    </ActionForm>
  );
}

export function LinkJobForm({
  candidateId,
  jobs,
}: {
  candidateId: string;
  jobs: { id: string; title: string }[];
}) {
  if (jobs.length === 0) {
    return (
      <p className="text-xs font-light text-muted-foreground">No other open vacancies to link.</p>
    );
  }
  return (
    <AddPanel label="Link to a vacancy">
      <ActionForm action={linkCandidateToJob} label="Link to a vacancy" className="space-y-3">
        {(state) => (
          <>
            <input type="hidden" name="candidateId" value={candidateId} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="link-jobId" label="Vacancy" error={fieldError(state, "jobId")}>
                <select
                  {...fieldProps("link-jobId", fieldError(state, "jobId"), undefined, "jobId")}
                  className={selectClassName}
                  defaultValue=""
                >
                  <option value="" disabled>
                    Choose a vacancy
                  </option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="link-stage" label="Start in stage">
                <select
                  {...fieldProps("link-stage", undefined, undefined, "stage")}
                  className={selectClassName}
                  defaultValue="to_review"
                >
                  {INITIAL_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {stageLabel(s)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Button type="submit" size="sm">
              Link candidate
            </Button>
            <Feedback state={state} />
          </>
        )}
      </ActionForm>
    </AddPanel>
  );
}

// ---------------------------------------------------------------------------
// Activities and tasks
// ---------------------------------------------------------------------------

function MatchSelect({ id, matches }: { id: string; matches: Option[] }) {
  if (matches.length === 0) return null;
  return (
    <Field id={id} label="Related vacancy (optional)">
      <select
        {...fieldProps(id, undefined, undefined, "jobMatchId")}
        className={selectClassName}
        defaultValue=""
      >
        <option value="">None</option>
        {matches.map((m) => (
          <option key={m.id} value={m.id}>
            {m.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function ActivityForm({ candidateId, matches }: { candidateId: string; matches: Option[] }) {
  return (
    <AddPanel label="Log activity">
      <ActionForm action={logActivity} label="Log activity" className="space-y-3">
        {(state) => (
          <>
            <input type="hidden" name="candidateId" value={candidateId} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                id="activity-type"
                label="Type"
                hint="Calls, e-mails, messages and meetings count as contact for retention."
              >
                <select
                  {...fieldProps("activity-type", undefined, "hint", "type")}
                  className={selectClassName}
                  defaultValue="note"
                >
                  {activityTypeSchema.options.map((t) => (
                    <option key={t} value={t}>
                      {ACTIVITY_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="activity-date" label="Date" error={fieldError(state, "occurredOn")}>
                <Input
                  {...fieldProps(
                    "activity-date",
                    fieldError(state, "occurredOn"),
                    undefined,
                    "occurredOn",
                  )}
                  type="date"
                  max={brusselsToday()}
                />
              </Field>
              <MatchSelect id="activity-match" matches={matches} />
            </div>
            <Field id="activity-notes" label="Notes" error={fieldError(state, "notes")}>
              <textarea
                {...fieldProps("activity-notes", fieldError(state, "notes"), undefined, "notes")}
                className={textareaClassName}
                maxLength={10000}
              />
            </Field>
            <Button type="submit" size="sm">
              Save activity
            </Button>
            <Feedback state={state} />
          </>
        )}
      </ActionForm>
    </AddPanel>
  );
}

export function TaskForm({
  candidateId,
  matches,
  members,
}: {
  candidateId: string;
  matches: Option[];
  members: { id: string; name: string }[];
}) {
  return (
    <AddPanel label="Add task">
      <ActionForm action={createTask} label="Add task" className="space-y-3">
        {(state) => (
          <>
            <input type="hidden" name="candidateId" value={candidateId} />
            <Field
              id="task-description"
              label="Task"
              error={fieldError(state, "description")}
              required
            >
              <Input
                {...fieldProps(
                  "task-description",
                  fieldError(state, "description"),
                  undefined,
                  "description",
                )}
                maxLength={2000}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="task-due" label="Due date" error={fieldError(state, "dueDate")}>
                <Input
                  {...fieldProps("task-due", fieldError(state, "dueDate"), undefined, "dueDate")}
                  type="date"
                />
              </Field>
              <Field id="task-assignee" label="Assigned to">
                <select
                  {...fieldProps("task-assignee", undefined, undefined, "assignedUserId")}
                  className={selectClassName}
                  defaultValue=""
                >
                  <option value="">Nobody yet</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </Field>
              <MatchSelect id="task-match" matches={matches} />
            </div>
            <Button type="submit" size="sm">
              Save task
            </Button>
            <Feedback state={state} />
          </>
        )}
      </ActionForm>
    </AddPanel>
  );
}

export function TaskStatusButton({
  id,
  candidateId,
  status,
  label,
  subject,
}: {
  id: string;
  candidateId: string;
  status: TaskStatus;
  label: string;
  subject: string;
}) {
  return (
    <ActionForm action={setTaskStatus} label={`${label}: ${subject}`} className="space-y-1">
      {(state) => (
        <>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="candidateId" value={candidateId} />
          <input type="hidden" name="status" value={status} />
          <Button type="submit" size="sm" variant="ghost" aria-label={`${label}: ${subject}`}>
            {label}
          </Button>
          {state && !state.ok ? <Feedback state={state} /> : null}
        </>
      )}
    </ActionForm>
  );
}

// ---------------------------------------------------------------------------
// GDPR records
// ---------------------------------------------------------------------------

export function ConsentForm({ candidateId }: { candidateId: string }) {
  const [notice, setNotice] = useState("not_sent");
  return (
    <AddPanel label="Record legal basis">
      <ActionForm action={addConsentRecord} label="Record legal basis" className="space-y-3">
        {(state) => (
          <>
            <input type="hidden" name="candidateId" value={candidateId} />
            <Field
              id="consent-purpose"
              label="Purpose"
              error={fieldError(state, "purpose")}
              required
            >
              <Input
                {...fieldProps(
                  "consent-purpose",
                  fieldError(state, "purpose"),
                  undefined,
                  "purpose",
                )}
                maxLength={300}
                placeholder="e.g. recruitment for cleanroom engineering roles"
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="consent-basis" label="Legal basis" error={fieldError(state, "legalBasis")}>
                <select
                  {...fieldProps(
                    "consent-basis",
                    fieldError(state, "legalBasis"),
                    undefined,
                    "legalBasis",
                  )}
                  className={selectClassName}
                  defaultValue="legitimate_interest"
                >
                  {legalBasisSchema.options.map((b) => (
                    <option key={b} value={b}>
                      {LEGAL_BASIS_LABELS[b]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="consent-source" label="Where the data came from">
                <Input
                  {...fieldProps("consent-source", undefined, undefined, "informationSource")}
                  maxLength={300}
                />
              </Field>
              <Field id="consent-notice" label="Privacy notice">
                <select
                  {...fieldProps("consent-notice", undefined, undefined, "noticeStatus")}
                  className={selectClassName}
                  value={notice}
                  onChange={(e) => setNotice(e.target.value)}
                >
                  {noticeStatusSchema.options.map((s) => (
                    <option key={s} value={s}>
                      {NOTICE_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </Field>
              {notice === "sent" ? (
                <Field
                  id="consent-notice-date"
                  label="Notice sent on"
                  error={fieldError(state, "noticeSentOn")}
                  required
                >
                  <Input
                    {...fieldProps(
                      "consent-notice-date",
                      fieldError(state, "noticeSentOn"),
                      undefined,
                      "noticeSentOn",
                    )}
                    type="date"
                    max={brusselsToday()}
                  />
                </Field>
              ) : null}
            </div>
            <Button type="submit" size="sm">
              Save record
            </Button>
            <Feedback state={state} />
          </>
        )}
      </ActionForm>
    </AddPanel>
  );
}

const CONSENT_EVENT_LABELS: Record<ConsentEvent, string> = {
  notice_sent: "Mark notice sent",
  objection: "Record objection",
  withdrawal: "Record withdrawal",
};

export function ConsentEventButton({
  id,
  candidateId,
  event,
}: {
  id: string;
  candidateId: string;
  event: ConsentEvent;
}) {
  return (
    <ActionForm
      action={recordConsentEvent}
      label={CONSENT_EVENT_LABELS[event]}
      className="space-y-1"
    >
      {(state) => (
        <>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="candidateId" value={candidateId} />
          <input type="hidden" name="event" value={event} />
          <Button type="submit" size="sm" variant={event === "notice_sent" ? "outline" : "ghost"}>
            {CONSENT_EVENT_LABELS[event]}
          </Button>
          <Feedback state={state} />
        </>
      )}
    </ActionForm>
  );
}
