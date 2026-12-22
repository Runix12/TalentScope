import Link from "next/link";
import { TriangleAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { CardHeading } from "@/components/common/card-heading";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { VacancyOverviewRow } from "@/features/dashboard/metrics";
import { JOB_STATUS_LABELS, REGION_LABELS } from "@/lib/validation";
import { cn } from "@/lib/utils";

export function VacancyOverview({
  rows,
  live = false,
}: {
  rows: readonly VacancyOverviewRow[];
  live?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardHeading>Active vacancy overview</CardHeading>
        <CardDescription>
          Open and paused vacancies with their current candidate flow.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-6">Vacancy</TableHead>
              <TableHead>Region</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Active</TableHead>
              <TableHead className="text-right">To review</TableHead>
              <TableHead className="pr-6 text-right">New this week</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={6}
                  className="px-6 py-6 text-center text-sm font-light text-muted-foreground"
                >
                  No open or paused vacancies.
                </TableCell>
              </TableRow>
            ) : null}
            {rows.map(
              ({ vacancy, activeCandidates, awaitingReview, newThisWeek, lowFlow }, index) => (
                <TableRow key={vacancy.id} className={cn(index % 2 === 1 && "bg-abn-pale-teal/15")}>
                  <TableCell className="pl-6">
                    {live ? (
                      <Link
                        href={`/pipeline/${vacancy.id}`}
                        className="font-normal text-abn-navy underline-offset-4 hover:underline"
                      >
                        {vacancy.title}
                      </Link>
                    ) : (
                      <div className="font-normal text-abn-navy">{vacancy.title}</div>
                    )}
                    {vacancy.location ? (
                      <div className="text-xs font-light text-muted-foreground">
                        {vacancy.location}
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell className="font-light">
                    {vacancy.region ? (
                      REGION_LABELS[vacancy.region]
                    ) : (
                      <span className="text-muted-foreground">Not specified</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={vacancy.status === "open" ? "secondary" : "outline"}
                      className="font-normal"
                    >
                      {JOB_STATUS_LABELS[vacancy.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <span className="inline-flex items-center justify-end gap-1.5">
                      {lowFlow ? (
                        <TriangleAlert aria-hidden="true" className="size-3.5 text-warning" />
                      ) : null}
                      {activeCandidates}
                      {lowFlow ? <span className="sr-only">(low candidate flow)</span> : null}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{awaitingReview}</TableCell>
                  <TableCell className="pr-6 text-right tabular-nums">{newThisWeek}</TableCell>
                </TableRow>
              ),
            )}
          </TableBody>
        </Table>
        <p className="flex items-center gap-1.5 px-6 pt-3 text-xs font-light text-muted-foreground">
          <TriangleAlert aria-hidden="true" className="size-3.5 text-warning" />
          Low candidate flow: open vacancy with fewer than 2 active candidates.
        </p>
      </CardContent>
    </Card>
  );
}
