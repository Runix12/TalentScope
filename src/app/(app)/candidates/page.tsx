import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, Users } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { ListFilters } from "@/components/common/list-filters";
import { ModulePlaceholder } from "@/components/common/module-placeholder";
import { PageHeader } from "@/components/common/page-header";
import { selectClassName } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RetentionBadge } from "@/features/candidates/components/retention-badge";
import { candidatesModule } from "@/features/candidates/module";
import { listCandidates } from "@/features/candidates/queries.server";
import { getAuthContext } from "@/lib/auth/session.server";
import { hasPermission } from "@/lib/permissions";
import { REGION_LABELS, regionSchema } from "@/lib/validation/common";

export const metadata: Metadata = { title: candidatesModule.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function CandidatesContent({ searchParams }: { searchParams: SearchParams }) {
  const auth = await getAuthContext();
  if (auth.status !== "member") return <ModulePlaceholder module={candidatesModule} icon={Users} />;

  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const region = regionSchema.safeParse(params.region);
  const expiredOnly = params.retention === "expired";
  const candidates = await listCandidates({
    q: q || undefined,
    region: region.success ? region.data : undefined,
    expiredOnly,
  });
  const canWrite = hasPermission(auth.profile.role, "candidates:write");
  const filtered = Boolean(q) || region.success || expiredOnly;

  return (
    <>
      {params.deleted ? (
        <p role="status" className="rounded-md border border-abn-teal/30 bg-white p-3 text-sm text-abn-teal-text">
          The candidate and all linked data were deleted.
        </p>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <ListFilters label="Filter candidates" q={q} placeholder="Search name, headline, employer or e-mail">
          <div>
            <label htmlFor="region" className="sr-only">
              Region
            </label>
            <select id="region" name="region" defaultValue={region.success ? region.data : ""} className={`${selectClassName} w-48`}>
              <option value="">All regions</option>
              {Object.entries(REGION_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="retention" className="sr-only">
              Retention
            </label>
            <select id="retention" name="retention" defaultValue={expiredOnly ? "expired" : ""} className={`${selectClassName} w-52`}>
              <option value="">Any retention date</option>
              <option value="expired">Retention date passed</option>
            </select>
          </div>
        </ListFilters>
        {canWrite ? (
          <Button asChild>
            <Link href="/candidates/new">
              <Plus aria-hidden="true" />
              New candidate
            </Link>
          </Button>
        ) : null}
      </div>

      {candidates.length === 0 ? (
        <EmptyState icon={Users} title={filtered ? "No candidates match these filters" : "No candidates yet"}>
          {expiredOnly ? (
            <p>No candidate is past the retention date.</p>
          ) : filtered ? (
            <p>Change the search or filters.</p>
          ) : (
            <p>Add candidates manually; authorized sourcing integrations follow in a later phase.</p>
          )}
        </EmptyState>
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-6">Candidate</TableHead>
                <TableHead>Current employer</TableHead>
                <TableHead>Region</TableHead>
                <TableHead className="text-right">Vacancies</TableHead>
                <TableHead className="pr-6 text-right">Keep until</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {candidates.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="pl-6">
                    <Link href={`/candidates/${c.id}`} className="font-normal text-abn-navy underline-offset-4 hover:underline">
                      {c.fullName}
                    </Link>
                    {c.headline ? <span className="block text-xs font-light text-muted-foreground">{c.headline}</span> : null}
                  </TableCell>
                  <TableCell>{c.currentCompany ?? <span className="text-muted-foreground">Unknown</span>}</TableCell>
                  <TableCell>{c.region ? REGION_LABELS[c.region] : <span className="text-muted-foreground">Unknown</span>}</TableCell>
                  <TableCell className="text-right tabular-nums">{c.jobCount}</TableCell>
                  <TableCell className="pr-6 text-right">
                    <RetentionBadge retention={c.retention} />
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

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader title={candidatesModule.title} description={candidatesModule.summary} />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <CandidatesContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}
