import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import type { RunStatus } from "../engine.server";

const LABELS: Record<RunStatus, string> = {
  running: "Unfinished",
  completed: "Completed",
  failed: "Failed",
  skipped: "Skipped",
};

export function AutomationRunBadge({ status }: { status: RunStatus }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "font-normal",
        status === "completed" && "border-transparent bg-abn-teal/15 text-abn-teal-text",
        status === "failed" && "border-destructive/40 text-destructive",
      )}
    >
      {LABELS[status]}
    </Badge>
  );
}
