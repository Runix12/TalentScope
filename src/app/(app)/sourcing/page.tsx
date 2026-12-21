import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Radar, Upload } from "lucide-react";

import { CardHeading } from "@/components/common/card-heading";
import { EmptyState } from "@/components/common/empty-state";
import { ModulePlaceholder } from "@/components/common/module-placeholder";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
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
import { AutomationSection } from "@/features/automation/components/automation-section";
import { RunStatusBadge } from "@/features/sourcing/components/run-status-badge";
import { sourcingModule } from "@/features/sourcing/module";
import { listRuns } from "@/features/sourcing/queries.server";
import { getAuthContext } from "@/lib/auth/session.server";
import { formatDateTime } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";

export const metadata: Metadata = { title: sourcingModule.title };

function Sources() {
  return (
    <Card>
      <CardHeader>
        <CardHeading>Sources</CardHeading>
        <CardDescription>
          Only sources approved for recruitment use. Each one is a separate adapter, so a provider
          can be added or replaced without changing the rest of TalentScope.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-3 text-sm md:grid-cols-3">
          <div className="rounded-md border bg-white p-3">
            <dt className="font-heading font-semibold text-primary">Controlled file import</dt>
            <dd className="mt-1 font-light">
              Available. CSV exports from our own systems, events, referrals or a contracted
              provider, with the origin declared per file.
            </dd>
          </div>
          <div className="rounded-md border bg-white p-3">
            <dt className="font-heading font-semibold text-primary">LinkedIn</dt>
            <dd className="mt-1 font-light">
              Not connected. Only through an approved LinkedIn integration; no scraping and no file
              exports.
            </dd>
          </div>
          <div className="rounded-md border bg-white p-3">
            <dt className="font-heading font-semibold text-primary">Data providers</dt>
            <dd className="mt-1 font-light">
              None approved yet. Requires a vendor assessment (Belgian coverage, lawful basis,
              recruitment use) and a contract.
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}

async function Runs() {
  const auth = await getAuthContext();
  if (auth.status !== "member") return <ModulePlaceholder module={sourcingModule} icon={Radar} />;
  const canRun =
    hasPermission(auth.profile.role, "sourcing:run") &&
    hasPermission(auth.profile.role, "candidates:write");
  const runs = await listRuns();
  return (
    <>
      {canRun ? (
        <div>
          <Button asChild>
            <Link href="/sourcing/new">
              <Upload aria-hidden="true" />
              Import candidates
            </Link>
          </Button>
        </div>
      ) : null}
      {runs.length === 0 ? (
        <EmptyState icon={Radar} title="No sourcing runs yet">
          <p>Import a candidate file for a vacancy to start.</p>
        </EmptyState>
      ) : (
        <Card className="py-0">
          <Table aria-label="Sourcing runs">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-6">Run</TableHead>
                <TableHead>Vacancy</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Rows read</TableHead>
                <TableHead className="text-right">New</TableHead>
                <TableHead className="pr-6 text-right">Known / review</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {runs.map((run) => (
                <TableRow key={run.id}>
                  <TableCell className="pl-6">
                    <Link
                      href={`/sourcing/${run.id}`}
                      className="text-abn-navy underline-offset-4 hover:underline"
                    >
                      {run.fileName ?? run.source}
                    </Link>
                    <span className="block text-xs font-light text-muted-foreground">
                      {formatDateTime(run.createdAt)}
                      {run.createdByName ? ` · ${run.createdByName}` : ""}
                    </span>
                  </TableCell>
                  <TableCell>{run.jobTitle}</TableCell>
                  <TableCell>
                    <RunStatusBadge status={run.status} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{run.profilesFound}</TableCell>
                  <TableCell className="text-right tabular-nums">{run.newProfiles}</TableCell>
                  <TableCell className="pr-6 text-right tabular-nums">
                    {run.duplicatesSkipped}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </>
  );
}

export default function Page() {
  return (
    <>
      <PageHeader title={sourcingModule.title} description={sourcingModule.summary} />
      <Suspense fallback={<Skeleton className="h-48 w-full" />}>
        <Runs />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <AutomationSection />
      </Suspense>
      <Sources />
    </>
  );
}
