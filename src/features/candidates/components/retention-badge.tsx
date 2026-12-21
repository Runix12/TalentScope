import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import type { RetentionInfo } from "@/features/candidates/queries.server";

export function RetentionBadge({ retention }: { retention: RetentionInfo }) {
  if (!retention.expiresAt) return <span className="text-muted-foreground">Unknown</span>;
  if (retention.expired) {
    return (
      <Badge variant="outline" className="border-destructive/40 font-normal text-destructive">
        Expired {formatDate(retention.expiresAt)}
      </Badge>
    );
  }
  return <span className="text-sm text-muted-foreground">{formatDate(retention.expiresAt)}</span>;
}
