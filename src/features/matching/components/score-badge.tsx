import { Badge } from "@/components/ui/badge";

/** Match score as a neutral number: a support signal, never a verdict. */
export function ScoreBadge({ score }: { score: number | null }) {
  if (score === null) {
    return (
      <Badge variant="outline" className="font-normal text-muted-foreground">
        Insufficient data
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-abn-navy/20 bg-secondary font-normal tabular-nums text-abn-navy"
    >
      {score.toFixed(1)} / 100
    </Badge>
  );
}
