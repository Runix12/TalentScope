import { Badge } from "@/components/ui/badge";
import { JOB_STATUS_LABELS, type JobStatus } from "@/lib/validation/job";
import { cn } from "@/lib/utils";

const STYLES: Record<JobStatus, string> = {
  draft: "border-abn-gray/40 bg-white text-abn-navy-text",
  open: "border-transparent bg-abn-teal/15 text-abn-teal-text",
  paused: "border-abn-navy/20 bg-secondary text-abn-navy",
  closed: "border-transparent bg-muted text-muted-foreground",
};

export function JobStatusBadge({ status }: { status: JobStatus }) {
  return (
    <Badge variant="outline" className={cn("font-normal", STYLES[status])}>
      {JOB_STATUS_LABELS[status]}
    </Badge>
  );
}
