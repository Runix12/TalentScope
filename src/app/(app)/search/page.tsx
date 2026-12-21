import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Search } from "lucide-react";

import { CardHeading } from "@/components/common/card-heading";
import { EmptyState } from "@/components/common/empty-state";
import { ListFilters } from "@/components/common/list-filters";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { JobStatusBadge } from "@/features/jobs/components/job-status-badge";
import { searchEverything } from "@/features/search/search.server";
import { getAuthContext } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/format";
import { ACTIVITY_TYPE_LABELS } from "@/lib/validation/crm";

export const metadata: Metadata = { title: "Search" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardHeading>
          {title} <span className="text-sm font-normal text-muted-foreground">({count})</span>
        </CardHeading>
      </CardHeader>
      <CardContent>
        {count === 0 ? (
          <p className="text-sm font-light text-muted-foreground">No matches.</p>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}

/** Short excerpt around the first match, so long notes stay readable. */
function excerpt(text: string, term: string, radius = 80) {
  const at = text.toLowerCase().indexOf(term.toLowerCase());
  if (at < 0 || text.length <= radius * 2) return text.slice(0, radius * 2);
  const start = Math.max(0, at - radius);
  return `${start > 0 ? "…" : ""}${text.slice(start, at + term.length + radius)}${at + term.length + radius < text.length ? "…" : ""}`;
}

async function Results({ searchParams }: { searchParams: SearchParams }) {
  const auth = await getAuthContext();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";

  if (auth.status !== "member") {
    return (
      <EmptyState icon={Search} title="Search needs a connected workspace">
        <p>
          Connect a Supabase project and sign in to search candidates, vacancies and activities.
        </p>
      </EmptyState>
    );
  }

  const form = (
    <ListFilters
      label="Search everything"
      q={q}
      placeholder="Name, company, vacancy, note…"
      submitLabel="Search"
    />
  );
  if (q.length < 2) {
    return (
      <>
        {form}
        <p className="text-sm font-light text-muted-foreground">Type at least two characters.</p>
      </>
    );
  }

  const results = await searchEverything(q);
  const total = results.candidates.length + results.jobs.length + results.activities.length;
  return (
    <>
      {form}
      <p role="status" className="text-sm text-muted-foreground">
        {total === 0
          ? `Nothing found for “${q}”.`
          : `${total} result${total === 1 ? "" : "s"} for “${q}”.`}
      </p>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Section title="Candidates" count={results.candidates.length}>
          <ul className="divide-y" aria-label="Candidate results">
            {results.candidates.map((c) => (
              <li key={c.id} className="py-2 text-sm first:pt-0 last:pb-0">
                <Link href={`/candidates/${c.id}`} className="text-abn-navy hover:underline">
                  {c.fullName}
                </Link>
                {c.detail ? (
                  <span className="block text-xs font-light text-muted-foreground">{c.detail}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Vacancies" count={results.jobs.length}>
          <ul className="divide-y" aria-label="Vacancy results">
            {results.jobs.map((j) => (
              <li
                key={j.id}
                className="flex items-start justify-between gap-2 py-2 text-sm first:pt-0 last:pb-0"
              >
                <span className="min-w-0">
                  <Link href={`/jobs/${j.id}`} className="text-abn-navy hover:underline">
                    {j.title}
                  </Link>
                  {j.detail ? (
                    <span className="block text-xs font-light text-muted-foreground">
                      {j.detail}
                    </span>
                  ) : null}
                </span>
                <JobStatusBadge status={j.status} />
              </li>
            ))}
          </ul>
        </Section>
      </div>
      <Section title="Activities and notes" count={results.activities.length}>
        <ul className="divide-y" aria-label="Activity results">
          {results.activities.map((a) => (
            <li key={a.id} className="py-2 text-sm first:pt-0 last:pb-0">
              <Link href={`/candidates/${a.candidateId}`} className="text-abn-navy hover:underline">
                {a.candidateName}
              </Link>
              <span className="text-xs font-light text-muted-foreground">
                {" "}
                · {ACTIVITY_TYPE_LABELS[a.type]} · {formatDate(a.occurredAt)}
              </span>
              <span className="block text-xs font-light">{excerpt(a.notes, q)}</span>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

export default function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader
        title="Search"
        description="Candidates, vacancies and activity notes in your organization."
      />
      <Suspense fallback={<Skeleton className="h-48 w-full" />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </>
  );
}
