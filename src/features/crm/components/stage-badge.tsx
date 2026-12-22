import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { PIPELINE_STAGES, type PipelineStage } from "@/lib/validation/pipeline";

const CLOSED: ReadonlySet<PipelineStage> = new Set(["not_interested", "archived"]);

export function StageBadge({ stage }: { stage: PipelineStage }) {
  const label = PIPELINE_STAGES.find((s) => s.id === stage)?.label ?? stage;
  return (
    <Badge
      variant="outline"
      className={cn(
        "font-normal",
        stage === "hired"
          ? "border-transparent bg-abn-teal/15 text-abn-teal-text"
          : CLOSED.has(stage)
            ? "border-transparent bg-muted text-muted-foreground"
            : "border-abn-navy/20 bg-secondary text-abn-navy",
      )}
    >
      {label}
    </Badge>
  );
}
