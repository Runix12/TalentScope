import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";

import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
  auditFilterSchema,
  listAuditEntries,
} from "@/features/audit/queries.server";
import { checkPermission } from "@/lib/auth/session.server";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Audit log" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const selectClass =
  "h-9 rounded-md border border-input bg-white px-3 text-sm shadow-xs focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none";

async function AuditContent({ searchParams }: { searchParams: SearchParams }) {
  const check = await checkPermission("audit:read");
  if (!check.ok) {
    return <p className="text-sm text-muted-foreground">Only admins can read the audit log.</p>;
  }
  const raw = await searchParams;
  const filters = auditFilterSchema.parse({
    entity: typeof raw.entity === "string" && raw.entity ? raw.entity : undefined,
    action: typeof raw.action === "string" && raw.action ? raw.action : undefined,
    before: typeof raw.before === "string" ? raw.before : undefined,
  });
  const result = await listAuditEntries(filters);
  if (!result)
    return <p className="text-sm text-destructive">The audit log could not be loaded.</p>;

  const olderHref = () => {
    const params = new URLSearchParams();
    if (filters.entity) params.set("entity", filters.entity);
    if (filters.action) params.set("action", filters.action);
    params.set("before", String(result.nextBefore));
    return `/settings/audit?${params.toString()}`;
  };

  return (
    <>
      <form aria-label="Filter audit log" className="flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-sm">
          <span className="block text-xs font-light text-muted-foreground">Record type</span>
          <select name="entity" defaultValue={filters.entity ?? ""} className={selectClass}>
            <option value="">All</option>
            {Object.entries(AUDIT_ENTITIES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="block text-xs font-light text-muted-foreground">Action</span>
          <select name="action" defaultValue={filters.action ?? ""} className={selectClass}>
            <option value="">All</option>
            {Object.entries(AUDIT_ACTIONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="outline">
          Filter
        </Button>
      </form>

      {result.entries.length === 0 ? (
        <p className="text-sm font-light text-muted-foreground">
          No audit entries match these filters.
        </p>
      ) : (
        <Card className="py-0">
          <Table aria-label="Audit entries">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-6">When</TableHead>
                <TableHead>Who</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Record</TableHead>
                <TableHead className="pr-6">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.entries.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="pl-6 font-light whitespace-nowrap">
                    {formatDateTime(e.createdAt)}
                  </TableCell>
                  <TableCell>{e.actor}</TableCell>
                  <TableCell>{AUDIT_ACTIONS[e.action] ?? e.action}</TableCell>
                  <TableCell>
                    {AUDIT_ENTITIES[e.entityType] ?? e.entityType}
                    {e.entityId ? (
                      <span className="block font-mono text-[11px] text-muted-foreground">
                        {e.entityId.slice(0, 8)}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell className="pr-6 text-xs font-light whitespace-normal">
                    {e.details ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      {result.nextBefore ? (
        <div>
          <Button asChild variant="outline">
            <Link href={olderHref()}>Older entries</Link>
          </Button>
        </div>
      ) : null}
    </>
  );
}

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <div>
        <Link
          href="/settings"
          className="inline-flex items-center gap-1 text-sm text-abn-navy hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Settings
        </Link>
      </div>
      <PageHeader
        title="Audit log"
        description="Who created, changed, deleted or exported which record, and when. Only identifiers and changed field names are stored, never the values."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <AuditContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}
