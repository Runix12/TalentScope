import { CalendarClock, Play } from "lucide-react";

import { CardHeading } from "@/components/common/card-heading";
import { ActionForm } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { continueRun, startManualRun } from "@/features/automation/actions";
import {
  getAutomationSettings,
  listAutomationRuns,
  type AutomationRunRow,
} from "@/features/automation/queries.server";
import { getAuthContext } from "@/lib/auth/session.server";
import { formatDateTime } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";

import { AutomationRunBadge } from "./automation-run-badge";
import { SummaryList } from "./summary-list";

function runLabel(run: AutomationRunRow): string {
  if (run.trigger === "schedule") return `Weekly run ${run.runKey.replace("weekly:", "")}`;
  return run.requestedBy ? `Manual run by ${run.requestedBy}` : "Manual run";
}

function resultText(run: AutomationRunRow): string {
  if (run.summary) {
    return `${run.summary.newCandidates} new · ${run.summary.assessments.assessed} assessed · ${run.summary.awaitingReview} to review`;
  }
  if (run.status === "failed") return `${run.errorCount} error${run.errorCount === 1 ? "" : "s"}`;
  if (run.status === "running") return run.step ? `Stopped at: ${run.step}` : "Not started";
  return "—";
}

/** Weekly automation on the Sourcing page: status, "Run now" and the run log. */
export async function AutomationSection() {
  const auth = await getAuthContext();
  if (auth.status !== "member") return null;
  const [settings, runs] = await Promise.all([getAutomationSettings(), listAutomationRuns(8)]);
  if (!settings) return null;
  const canRun = hasPermission(auth.profile.role, "sourcing:run");
  const hasUnfinished = runs.some((run) => run.status === "running");
  const latest = runs.find((run) => run.summary);

  return (
    <Card>
      <CardHeader>
        <CardHeading>Weekly automation</CardHeading>
        <CardDescription>
          {settings.weeklyEnabled
            ? "On. n8n starts a run every Monday at 07:00 (Brussels time)."
            : "Paused. An admin can switch the weekly run on in Settings."}{" "}
          A run assesses waiting matches with AI (at most {settings.maxAssessmentsPerRun} per run
          {settings.aiMatchingEnabled ? "" : ", currently switched off"}) and writes a summary with
          counts only. It never moves a candidate in the pipeline.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {canRun && !hasUnfinished ? (
          <ActionForm action={startManualRun} label="Run now" className="space-y-2">
            <Button type="submit" variant="outline">
              <Play aria-hidden="true" />
              Run now
            </Button>
          </ActionForm>
        ) : null}

        {runs.length === 0 ? (
          <p className="flex items-center gap-2 text-sm font-light text-muted-foreground">
            <CalendarClock aria-hidden="true" className="size-4" />
            No automation runs yet.
          </p>
        ) : (
          <div className="-mx-6">
            <Table aria-label="Automation runs">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-6">Run</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-6">Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runs.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell className="pl-6">{runLabel(run)}</TableCell>
                    <TableCell className="font-light">{formatDateTime(run.startedAt)}</TableCell>
                    <TableCell>
                      <AutomationRunBadge status={run.status} />
                    </TableCell>
                    <TableCell className="pr-6">
                      <span className="font-light">{resultText(run)}</span>
                      {run.status === "running" && canRun ? (
                        <ActionForm action={continueRun} label="Continue run" className="mt-2">
                          <input type="hidden" name="runId" value={run.id} />
                          <Button type="submit" size="sm" variant="outline">
                            Continue
                          </Button>
                        </ActionForm>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {latest?.summary ? (
          <section aria-label="Latest run summary" className="space-y-3 border-t pt-4">
            <h3 className="font-heading text-sm font-semibold text-abn-navy">
              Latest summary · {formatDateTime(latest.completedAt ?? latest.startedAt)}
            </h3>
            <SummaryList summary={latest.summary} />
          </section>
        ) : null}
      </CardContent>
    </Card>
  );
}
