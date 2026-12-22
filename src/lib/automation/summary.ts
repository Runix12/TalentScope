import { z } from "zod";

/** Blueprint §8: 10–25 net-new relevant profiles per week. A planning target, not a promise. */
export const WEEKLY_TARGET = { min: 10, max: 25 } as const;
/** Open vacancies with fewer new matches than this in a week are flagged as low flow. */
export const LOW_FLOW_THRESHOLD = 3;
/** Article 14 GDPR: inform people within one month when data was not obtained from them. */
export const NOTICE_DEADLINE_DAYS = 30;

export const AUTOMATION_STEPS = ["sources", "matching", "summary", "done"] as const;
export type AutomationStep = (typeof AUTOMATION_STEPS)[number];

/** Progress stored on a run, so an interrupted run continues where it stopped. */
export const runStateSchema = z.object({
  step: z.enum(AUTOMATION_STEPS).default("sources"),
  sources: z.object({ apiAdapters: z.number().int().min(0), note: z.string().max(500) }).optional(),
  matching: z
    .object({
      enabled: z.boolean(),
      cap: z.number().int().min(0),
      assessed: z.number().int().min(0),
      failed: z.number().int().min(0),
      upToDate: z.number().int().min(0),
      // Matches tried in this run, so a failure is not retried in a loop.
      tried: z.array(z.uuid()).max(400),
      note: z.string().max(500).optional(),
    })
    .optional(),
});
export type RunState = z.infer<typeof runStateSchema>;

/** Counts only: a weekly summary never carries candidate names or contact details. */
export const weeklySummarySchema = z.object({
  periodStart: z.string(),
  periodEnd: z.string(),
  newCandidates: z.number().int().min(0),
  newCandidatesByProvider: z.array(
    z.object({ provider: z.string(), count: z.number().int().min(0) }),
  ),
  target: z.object({ min: z.number(), max: z.number() }),
  awaitingReview: z.number().int().min(0),
  importRowsNeedingReview: z.number().int().min(0),
  privacyNoticesPending: z.number().int().min(0),
  privacyNoticesOverdue: z.number().int().min(0),
  retentionExpired: z.number().int().min(0),
  overdueTasks: z.number().int().min(0),
  openVacancies: z.number().int().min(0),
  lowFlowVacancies: z.array(z.object({ title: z.string(), newMatches: z.number().int().min(0) })),
  assessments: z.object({
    enabled: z.boolean(),
    assessed: z.number().int().min(0),
    failed: z.number().int().min(0),
    note: z.string().optional(),
  }),
  sources: z.object({ apiAdapters: z.number().int().min(0), note: z.string() }),
});
export type WeeklySummary = z.infer<typeof weeklySummarySchema>;

export type TargetStatus = "below" | "within" | "above";

export function targetStatus(
  count: number,
  target: { min: number; max: number } = WEEKLY_TARGET,
): TargetStatus {
  if (count < target.min) return "below";
  if (count > target.max) return "above";
  return "within";
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Plain-text weekly message for e-mail or Teams (counts only). */
export function summaryLines(summary: WeeklySummary): string[] {
  const status = targetStatus(summary.newCandidates, summary.target);
  const lines = [
    `New candidate profiles: ${summary.newCandidates} (target ${summary.target.min}–${summary.target.max}: ${status})`,
  ];
  for (const p of summary.newCandidatesByProvider) lines.push(`  · ${p.provider}: ${p.count}`);
  lines.push(
    `Waiting for recruiter review: ${plural(summary.awaitingReview, "match", "matches")}`,
    `Import rows to check (possible duplicates): ${summary.importRowsNeedingReview}`,
    `AI match assessments this run: ${summary.assessments.enabled ? `${summary.assessments.assessed} stored, ${summary.assessments.failed} failed` : "switched off"}`,
    `Privacy notices to send: ${summary.privacyNoticesPending} (${summary.privacyNoticesOverdue} older than ${NOTICE_DEADLINE_DAYS} days)`,
    `Profiles past their retention date: ${summary.retentionExpired}`,
    `Overdue tasks: ${summary.overdueTasks}`,
    `Open vacancies: ${summary.openVacancies}`,
  );
  if (summary.lowFlowVacancies.length) {
    lines.push(`Vacancies with fewer than ${LOW_FLOW_THRESHOLD} new matches this week:`);
    for (const v of summary.lowFlowVacancies) lines.push(`  · ${v.title}: ${v.newMatches}`);
  }
  lines.push(`Sources: ${summary.sources.note}`);
  lines.push("Scores are a support signal. Every decision stays with a recruiter.");
  return lines;
}
