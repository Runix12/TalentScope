import { CardHeading } from "@/components/common/card-heading";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type {
  SourcingRunStatus,
  SourcingRunSummary,
  VacancySummary,
} from "@/features/dashboard/types";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<SourcingRunStatus, { label: string; className: string }> = {
  completed: { label: "Completed", className: "border-success/30 bg-success/10 text-success" },
  running: { label: "Running", className: "border-abn-teal/40 bg-abn-light-cyan/40 text-abn-navy" },
  queued: { label: "Queued", className: "border-border bg-muted text-muted-foreground" },
  failed: {
    label: "Failed",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
};

export function SourcingActivity({
  runs,
  vacancies,
}: {
  runs: readonly SourcingRunSummary[];
  vacancies: readonly VacancySummary[];
}) {
  const titleFor = (id: string) => vacancies.find((v) => v.id === id)?.title ?? "Unknown vacancy";
  return (
    <Card>
      <CardHeader>
        <CardHeading>Recent sourcing activity</CardHeading>
        <CardDescription>Latest runs, with new profiles and skipped duplicates.</CardDescription>
      </CardHeader>
      <CardContent>
        {runs.length === 0 ? (
          <p className="text-sm font-light text-muted-foreground">
            No sourcing runs yet. Authorized sourcing integrations are added in a later phase.
          </p>
        ) : null}
        <ul className="divide-y">
          {runs.map((run) => {
            const status = STATUS_STYLE[run.status];
            return (
              <li
                key={run.id}
                className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="truncate text-sm text-abn-navy">{titleFor(run.vacancyId)}</p>
                  <p className="text-xs font-light text-muted-foreground">
                    {formatDateTime(run.startedAt)} · {run.sourceLabel}
                  </p>
                  {run.status === "failed" ? (
                    <p className="text-xs font-light text-destructive">
                      No profiles imported; run needs attention.
                    </p>
                  ) : (
                    <p className="text-xs font-light text-muted-foreground">
                      {run.newProfiles} new · {run.duplicatesSkipped} duplicates skipped
                    </p>
                  )}
                </div>
                <Badge variant="outline" className={cn("shrink-0 font-normal", status.className)}>
                  {status.label}
                </Badge>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
