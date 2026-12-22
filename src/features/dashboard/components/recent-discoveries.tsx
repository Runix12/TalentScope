import Link from "next/link";
import { UserRound } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { CardHeading } from "@/components/common/card-heading";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import type { CandidateDiscovery, VacancySummary } from "@/features/dashboard/types";
import { formatShortDate } from "@/lib/format";
import { PIPELINE_STAGES, REGION_LABELS } from "@/lib/validation";

const stageLabel = (id: CandidateDiscovery["stage"]) =>
  PIPELINE_STAGES.find((stage) => stage.id === id)?.label ?? id;

export function RecentDiscoveries({
  candidates,
  vacancies,
}: {
  candidates: readonly CandidateDiscovery[];
  vacancies: readonly VacancySummary[];
}) {
  const titleFor = (id: string) => vacancies.find((v) => v.id === id)?.title ?? "Unknown vacancy";
  return (
    <Card>
      <CardHeader>
        <CardHeading>Recent candidate discoveries</CardHeading>
        <CardDescription>Newest profiles and the vacancy they were found for.</CardDescription>
      </CardHeader>
      <CardContent>
        {candidates.length === 0 ? (
          <p className="text-sm font-light text-muted-foreground">
            No candidates linked to a vacancy yet.
          </p>
        ) : null}
        <ul className="divide-y">
          {candidates.map((candidate) => (
            <li key={candidate.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-abn-navy">
                <UserRound aria-hidden="true" className="size-4" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {candidate.candidateId ? (
                    <Link
                      href={`/candidates/${candidate.candidateId}`}
                      className="text-sm text-abn-navy hover:underline"
                    >
                      {candidate.label}
                    </Link>
                  ) : (
                    <p className="text-sm text-abn-navy">{candidate.label}</p>
                  )}
                  <Badge variant="outline" className="font-normal">
                    {stageLabel(candidate.stage)}
                  </Badge>
                </div>
                {candidate.headline ? (
                  <p className="truncate text-xs font-light">{candidate.headline}</p>
                ) : null}
                <p className="text-xs font-light text-muted-foreground">
                  For {titleFor(candidate.vacancyId)} ·{" "}
                  {candidate.region === "unknown"
                    ? "Region unknown"
                    : REGION_LABELS[candidate.region]}{" "}
                  · {formatShortDate(candidate.discoveredOn)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
