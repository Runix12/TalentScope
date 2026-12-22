import { Badge } from "@/components/ui/badge";
import type { ResultStatus, RunStatus } from "@/features/sourcing/queries.server";
import { cn } from "@/lib/utils";

const RUN_LABELS: Record<RunStatus, string> = {
  queued: "Queued",
  running: "Running",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};

export const RESULT_LABELS: Record<ResultStatus, string> = {
  new: "New profile",
  duplicate: "Already known",
  updated: "Updated",
  needs_review: "Needs review",
  skipped: "Skipped",
  error: "Not imported",
};

export function RunStatusBadge({ status }: { status: RunStatus }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "font-normal",
        status === "completed" && "border-transparent bg-abn-teal/15 text-abn-teal-text",
        status === "failed" && "border-destructive/40 text-destructive",
      )}
    >
      {RUN_LABELS[status]}
    </Badge>
  );
}

export function ResultStatusBadge({ status }: { status: ResultStatus }) {
  return (
    <Badge
      variant={status === "new" ? "secondary" : "outline"}
      className={cn(
        "font-normal",
        status === "needs_review" && "border-abn-navy/40 text-abn-navy",
        status === "error" && "border-destructive/40 text-destructive",
      )}
    >
      {RESULT_LABELS[status]}
    </Badge>
  );
}
