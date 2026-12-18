import { CircleAlert, CircleCheck, CircleDashed } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { IntegrationState, IntegrationStatus } from "@/lib/integrations";
import { cn } from "@/lib/utils";

const STATE: Record<IntegrationState, { label: string; icon: typeof CircleCheck; className: string }> = {
  configured: { label: "Configured", icon: CircleCheck, className: "border-success/30 bg-success/10 text-success" },
  not_configured: { label: "Not configured", icon: CircleDashed, className: "border-border bg-muted text-muted-foreground" },
  invalid: { label: "Invalid configuration", icon: CircleAlert, className: "border-destructive/30 bg-destructive/10 text-destructive" },
};

export function IntegrationStatusList({ items }: { items: readonly IntegrationStatus[] }) {
  return (
    <ul className="divide-y">
      {items.map((item) => {
        const state = STATE[item.state];
        const Icon = state.icon;
        return (
          <li key={item.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-0.5">
              <p className="text-sm text-abn-navy">{item.name}</p>
              <p className="text-xs font-light text-muted-foreground">{item.detail}</p>
            </div>
            <Badge variant="outline" className={cn("shrink-0 font-normal", state.className)}>
              <Icon aria-hidden="true" />
              {state.label}
            </Badge>
          </li>
        );
      })}
    </ul>
  );
}
