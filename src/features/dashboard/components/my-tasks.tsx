import Link from "next/link";

import { CardHeading } from "@/components/common/card-heading";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import type { TaskItem } from "@/features/crm/queries.server";
import { formatDate } from "@/lib/format";
import { brusselsToday } from "@/lib/validation/crm";

export function MyTasks({ tasks }: { tasks: readonly TaskItem[] }) {
  const today = brusselsToday();
  return (
    <Card>
      <CardHeader>
        <CardHeading>My open tasks</CardHeading>
        <CardDescription>Follow-ups assigned to you, soonest due first.</CardDescription>
      </CardHeader>
      <CardContent>
        {tasks.length === 0 ? (
          <p className="text-sm font-light text-muted-foreground">No open tasks assigned to you.</p>
        ) : (
          <ul className="divide-y" aria-label="My open tasks">
            {tasks.map((t) => {
              const overdue = t.dueDate !== null && t.dueDate < today;
              return (
                <li key={t.id} className="py-2 text-sm first:pt-0 last:pb-0">
                  <Link
                    href={`/candidates/${t.candidateId}`}
                    className="text-abn-navy hover:underline"
                  >
                    {t.description}
                  </Link>
                  <span className="block text-xs font-light text-muted-foreground">
                    {t.candidateName}
                    {t.dueDate ? (
                      <span className={overdue ? "text-destructive" : undefined}>
                        {" "}
                        · due {formatDate(t.dueDate)}
                        {overdue ? " (overdue)" : ""}
                      </span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
