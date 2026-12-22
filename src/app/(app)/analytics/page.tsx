import type { Metadata } from "next";
import { Suspense } from "react";
import { ChartColumn } from "lucide-react";

import { CardHeading } from "@/components/common/card-heading";
import { ModulePlaceholder } from "@/components/common/module-placeholder";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BarList } from "@/features/analytics/components/bar-list";
import { ColumnChart } from "@/features/analytics/components/column-chart";
import { analyticsModule } from "@/features/analytics/module";
import { getAnalytics } from "@/features/analytics/queries.server";
import { WEEKLY_TARGET } from "@/lib/automation/summary";
import { checkPermission } from "@/lib/auth/session.server";
import { formatDateTime, formatShortDate } from "@/lib/format";
import { PIPELINE_STAGES } from "@/lib/validation/pipeline";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: analyticsModule.title };

const percent = (count: number, total: number) =>
  total ? `${Math.round((count / total) * 100)}%` : "—";
const stageLabel = (id: string) => PIPELINE_STAGES.find((s) => s.id === id)?.label ?? id;

async function AnalyticsContent() {
  const check = await checkPermission("reports:read");
  if (!check.ok) return <ModulePlaceholder module={analyticsModule} icon={ChartColumn} />;
  const data = await getAnalytics();
  if (!data) {
    return (
      <p className="text-sm text-destructive">Analytics could not be loaded. Try again later.</p>
    );
  }
  const total = data.funnel[0]?.reached ?? 0;

  return (
    <>
      <p className="text-xs font-light text-muted-foreground">
        Calculated {formatDateTime(data.generatedAt)} from this organization&apos;s data. Counts
        only; scores and stages are support signals for recruiters, not decisions.
        {data.truncated ? " Some figures are based on the first 20,000 records." : ""}
      </p>

      <Card>
        <CardHeader>
          <CardHeading>Weekly sourcing yield</CardHeading>
          <CardDescription>
            New candidate profiles per week (Monday to Sunday, Brussels time) over the last 12
            weeks, against the planning target of {WEEKLY_TARGET.min}–{WEEKLY_TARGET.max}. The
            current week is still running and shown lighter.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: "Average per complete week", value: data.yield.average },
              { label: "Weeks within target", value: data.yield.weeksWithinTarget },
              { label: "Weeks below target", value: data.yield.weeksBelowTarget },
              { label: "Weeks above target", value: data.yield.weeksAboveTarget },
            ].map((item) => (
              <div key={item.label}>
                <dt className="text-xs font-light text-muted-foreground">{item.label}</dt>
                <dd className="font-heading text-2xl font-semibold tabular-nums text-abn-navy">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
          <ColumnChart
            title="New candidate profiles per week"
            unit="Profiles"
            reference={{
              label: `Target ${WEEKLY_TARGET.min}–${WEEKLY_TARGET.max}`,
              ...WEEKLY_TARGET,
            }}
            highlightLast="week in progress"
            columns={data.weeks.map((w) => ({
              key: w.week,
              label: formatShortDate(w.monday),
              value: w.count,
              description: `${w.week} (week of ${formatShortDate(w.monday)}): ${w.count} new profile${w.count === 1 ? "" : "s"}`,
            }))}
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardHeading>Pipeline conversion</CardHeading>
            <CardDescription>
              Of {total} candidate–vacancy match{total === 1 ? "" : "es"}, how many ever reached
              each stage (current stage and history). Not interested and archived are exits, not
              steps.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BarList
              title="Matches that reached each stage"
              unit="Matches"
              rows={data.funnel.map((step) => ({
                key: step.stage,
                label: stageLabel(step.stage),
                value: step.reached,
                share: step.share,
                note: percent(step.reached, total),
                description: `${stageLabel(step.stage)}: ${step.reached} of ${total} matches (${percent(step.reached, total)})`,
              }))}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardHeading>Match score distribution</CardHeading>
            <CardDescription>
              Latest AI match score per match, in bands of 20. {data.scores.unscored} of{" "}
              {data.scores.total} matches have no score yet or not enough evidence; they are not
              counted as low.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ColumnChart
              title="Matches per score band"
              unit="Matches"
              columns={data.scores.buckets.map((b) => ({
                key: b.label,
                label: b.label,
                value: b.count,
                description: `Score ${b.label}: ${b.count} match${b.count === 1 ? "" : "es"}`,
              }))}
            />
          </CardContent>
        </Card>
      </div>

      <Card className="pb-0">
        <CardHeader>
          <CardHeading>Source performance</CardHeading>
          <CardDescription>
            Profiles per source, and how many of them reached shortlisted or contacted for at least
            one vacancy.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          {data.sources.length === 0 ? (
            <p className="px-6 pb-6 text-sm font-light text-muted-foreground">
              No source records yet.
            </p>
          ) : (
            <Table aria-label="Source performance">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-6">Source</TableHead>
                  <TableHead className="text-right">Profiles</TableHead>
                  <TableHead className="text-right">Shortlisted or later</TableHead>
                  <TableHead className="pr-6 text-right">Contacted or later</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.sources.map((s) => (
                  <TableRow key={s.provider}>
                    <TableCell className="pl-6">{s.provider}</TableCell>
                    <TableCell className="text-right tabular-nums">{s.profiles}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {s.shortlisted}{" "}
                      <span className="text-xs font-light text-muted-foreground">
                        {percent(s.shortlisted, s.profiles)}
                      </span>
                    </TableCell>
                    <TableCell className="pr-6 text-right tabular-nums">
                      {s.contacted}{" "}
                      <span className="text-xs font-light text-muted-foreground">
                        {percent(s.contacted, s.profiles)}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardHeading>Data quality and freshness</CardHeading>
          <CardDescription>
            Share of candidate profiles with the information matching relies on. Missing information
            is shown as unknown in a match, never as a mismatch.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4" aria-label="Data quality">
            {data.quality.map((m) => {
              const attention =
                m.better === "lower" ? m.count > 0 : m.total > 0 && m.count / m.total < 0.5;
              return (
                <div key={m.id}>
                  <dt className="text-xs font-light text-muted-foreground">{m.label}</dt>
                  <dd
                    className={cn(
                      "font-heading text-2xl font-semibold tabular-nums",
                      attention ? "text-destructive" : "text-abn-navy",
                    )}
                  >
                    {percent(m.count, m.total)}
                  </dd>
                  <dd className="text-xs font-light text-muted-foreground">
                    {m.count} of {m.total}
                  </dd>
                </div>
              );
            })}
          </dl>
        </CardContent>
      </Card>
    </>
  );
}

export default function Page() {
  return (
    <>
      <PageHeader title={analyticsModule.title} description={analyticsModule.summary} />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <AnalyticsContent />
      </Suspense>
    </>
  );
}
