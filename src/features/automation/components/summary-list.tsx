import {
  LOW_FLOW_THRESHOLD,
  NOTICE_DEADLINE_DAYS,
  targetStatus,
  type WeeklySummary,
} from "@/lib/automation/summary";
import { cn } from "@/lib/utils";

const TARGET_TEXT = {
  below: "below the weekly target",
  within: "within the weekly target",
  above: "above the weekly target",
} as const;

/** Counts from a weekly run. Never names or contact details. */
export function SummaryList({ summary }: { summary: WeeklySummary }) {
  const status = targetStatus(summary.newCandidates, summary.target);
  const items: { label: string; value: number; hint?: string; warn?: boolean }[] = [
    {
      label: "New candidate profiles",
      value: summary.newCandidates,
      hint: `Target ${summary.target.min}–${summary.target.max}: ${TARGET_TEXT[status]}`,
    },
    {
      label: "Awaiting recruiter review",
      value: summary.awaitingReview,
      hint: "Discovered or to review",
    },
    {
      label: "Import rows to check",
      value: summary.importRowsNeedingReview,
      hint: "Possible duplicates",
      warn: summary.importRowsNeedingReview > 0,
    },
    {
      label: "AI assessments stored",
      value: summary.assessments.assessed,
      hint: summary.assessments.enabled
        ? summary.assessments.failed
          ? `${summary.assessments.failed} failed`
          : "In this run"
        : (summary.assessments.note ?? "Switched off"),
    },
    {
      label: "Privacy notices to send",
      value: summary.privacyNoticesPending,
      hint: `${summary.privacyNoticesOverdue} older than ${NOTICE_DEADLINE_DAYS} days`,
      warn: summary.privacyNoticesOverdue > 0,
    },
    {
      label: "Past retention date",
      value: summary.retentionExpired,
      warn: summary.retentionExpired > 0,
    },
    { label: "Overdue tasks", value: summary.overdueTasks, warn: summary.overdueTasks > 0 },
    { label: "Open vacancies", value: summary.openVacancies },
  ];

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {items.map((item) => (
          <div key={item.label}>
            <dt className="text-xs font-light text-muted-foreground">{item.label}</dt>
            <dd
              className={cn(
                "font-heading text-2xl font-semibold tabular-nums",
                item.warn ? "text-destructive" : "text-abn-navy",
              )}
            >
              {item.value}
            </dd>
            {item.hint ? (
              <dd className="text-xs font-light text-muted-foreground">{item.hint}</dd>
            ) : null}
          </div>
        ))}
      </dl>
      {summary.newCandidatesByProvider.length ? (
        <p className="text-sm font-light">
          <span className="font-normal">By source: </span>
          {summary.newCandidatesByProvider.map((p) => `${p.provider} ${p.count}`).join(" · ")}
        </p>
      ) : null}
      {summary.lowFlowVacancies.length ? (
        <div className="text-sm font-light">
          <p className="font-normal">
            Open vacancies with fewer than {LOW_FLOW_THRESHOLD} new matches this week
          </p>
          <ul className="mt-1 list-disc pl-5">
            {summary.lowFlowVacancies.map((v) => (
              <li key={v.title}>
                {v.title}: {v.newMatches}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="text-xs font-light text-muted-foreground">{summary.sources.note}</p>
    </div>
  );
}
