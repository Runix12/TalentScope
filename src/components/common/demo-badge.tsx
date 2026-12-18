import { FlaskConical } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const DEMO_DATA_DESCRIPTION =
  "Fictional demonstration data. These are not real candidates or vacancies, and no integration produced them.";

export function DemoBadge({ className }: { className?: string }) {
  return (
    <Badge
      variant="outline"
      title={DEMO_DATA_DESCRIPTION}
      className={cn(
        "border-abn-teal/40 bg-abn-light-cyan/50 font-normal text-abn-navy",
        className,
      )}
    >
      <FlaskConical aria-hidden="true" />
      Demo data
      <span className="sr-only">: {DEMO_DATA_DESCRIPTION}</span>
    </Badge>
  );
}
