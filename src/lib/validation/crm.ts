import { z } from "zod";

import { uuidSchema } from "@/lib/validation/common";
import { pipelineStageSchema } from "@/lib/validation/pipeline";

const optionalUuid = uuidSchema.optional();
const optionalText = (max: number) => z.string().trim().max(max).optional();

/** Today's calendar date in Brussels (YYYY-MM-DD). */
export function brusselsToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(now);
}

// ---------------------------------------------------------------------------
// Pipeline
// ---------------------------------------------------------------------------

/** Stages a recruiter can choose when linking a candidate to a vacancy. */
export const INITIAL_STAGES = ["to_review", "shortlisted"] as const;

export const linkMatchSchema = z.object({
  candidateId: uuidSchema,
  jobId: z.uuid("Choose a vacancy."),
  stage: z.enum(INITIAL_STAGES).default("to_review"),
});

export const stageChangeSchema = z.object({
  matchId: uuidSchema,
  stage: pipelineStageSchema,
  note: optionalText(2000),
});

// ---------------------------------------------------------------------------
// Activities
// ---------------------------------------------------------------------------

export const activityTypeSchema = z.enum(["note", "call", "email", "message", "meeting", "other"]);
export type ActivityType = z.infer<typeof activityTypeSchema>;

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  note: "Note",
  call: "Call",
  email: "E-mail",
  message: "Message",
  meeting: "Meeting",
  other: "Other",
};

/** Contact moments: these reset the retention period (see candidate_retention view). */
export const CONTACT_ACTIVITY_TYPES: ReadonlySet<ActivityType> = new Set([
  "call",
  "email",
  "message",
  "meeting",
]);

export const activityInputSchema = z
  .object({
    candidateId: uuidSchema,
    jobMatchId: optionalUuid,
    type: activityTypeSchema,
    notes: optionalText(10000),
    occurredOn: z.iso.date({ message: "Use a valid date." }).optional(),
  })
  .refine((v) => v.type !== "note" || v.notes, { message: "Write the note.", path: ["notes"] })
  .refine((v) => !v.occurredOn || v.occurredOn <= brusselsToday(), {
    message: "The date cannot be in the future.",
    path: ["occurredOn"],
  });

/** Timestamp for a recorded date: now for today (or no date), midday UTC otherwise. */
export function occurredAtFor(occurredOn: string | undefined, now: Date = new Date()): string {
  if (!occurredOn || occurredOn === brusselsToday(now)) return now.toISOString();
  return `${occurredOn}T12:00:00Z`;
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export const taskStatusSchema = z.enum(["open", "done", "cancelled"]);
export type TaskStatus = z.infer<typeof taskStatusSchema>;
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  open: "Open",
  done: "Done",
  cancelled: "Cancelled",
};

export const taskInputSchema = z.object({
  candidateId: uuidSchema,
  jobMatchId: optionalUuid,
  description: z.string().trim().min(1, "Describe the task.").max(2000),
  dueDate: z.iso.date({ message: "Use a valid date." }).optional(),
  assignedUserId: optionalUuid,
});

export const taskStatusChangeSchema = z.object({
  id: uuidSchema,
  candidateId: uuidSchema,
  status: taskStatusSchema,
});

// ---------------------------------------------------------------------------
// GDPR: legal basis and information notice
// ---------------------------------------------------------------------------

export const legalBasisSchema = z.enum([
  "consent",
  "legitimate_interest",
  "contract",
  "legal_obligation",
]);
export type LegalBasis = z.infer<typeof legalBasisSchema>;
export const LEGAL_BASIS_LABELS: Record<LegalBasis, string> = {
  consent: "Consent",
  legitimate_interest: "Legitimate interest",
  contract: "Contract (steps before an employment contract)",
  legal_obligation: "Legal obligation",
};

export const noticeStatusSchema = z.enum(["not_sent", "sent", "not_required"]);
export type NoticeStatus = z.infer<typeof noticeStatusSchema>;
export const NOTICE_STATUS_LABELS: Record<NoticeStatus, string> = {
  not_sent: "Privacy notice not sent yet",
  sent: "Privacy notice sent",
  not_required: "Privacy notice not required",
};

export const consentInputSchema = z
  .object({
    candidateId: uuidSchema,
    purpose: z.string().trim().min(1, "Describe the purpose.").max(300),
    legalBasis: legalBasisSchema,
    informationSource: optionalText(300),
    noticeStatus: noticeStatusSchema.default("not_sent"),
    noticeSentOn: z.iso.date({ message: "Use a valid date." }).optional(),
  })
  .refine((v) => v.noticeStatus !== "sent" || v.noticeSentOn, {
    message: "Enter when the notice was sent.",
    path: ["noticeSentOn"],
  })
  .refine((v) => !v.noticeSentOn || v.noticeSentOn <= brusselsToday(), {
    message: "The date cannot be in the future.",
    path: ["noticeSentOn"],
  });

export const consentEventSchema = z.object({
  id: uuidSchema,
  candidateId: uuidSchema,
  event: z.enum(["notice_sent", "objection", "withdrawal"]),
});
export type ConsentEvent = z.infer<typeof consentEventSchema>["event"];
