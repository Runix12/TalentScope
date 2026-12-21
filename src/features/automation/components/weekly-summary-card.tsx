import Link from "next/link";

import { CardHeading } from "@/components/common/card-heading";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { getLatestSummary } from "@/features/automation/queries.server";
import { formatDateTime } from "@/lib/format";

import { SummaryList } from "./summary-list";

/** Dashboard card with the latest weekly (or manual) run summary. */
export async function WeeklySummaryCard() {
  const run = await getLatestSummary();
  return (
    <Card>
      <CardHeader>
        <CardHeading>Weekly summary</CardHeading>
        <CardDescription>
          {run
            ? `From the ${run.trigger === "schedule" ? "weekly" : "manual"} run of ${formatDateTime(run.completedAt ?? run.startedAt)}. Counts only.`
            : "No run has finished yet. The first summary appears after the weekly run or a manual run."}{" "}
          <Link href="/sourcing" className="text-abn-navy underline underline-offset-4">
            Run log
          </Link>
        </CardDescription>
      </CardHeader>
      {run?.summary ? (
        <CardContent>
          <SummaryList summary={run.summary} />
        </CardContent>
      ) : null}
    </Card>
  );
}
