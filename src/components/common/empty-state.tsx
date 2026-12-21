import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Empty list state inside a card. */
export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-abn-teal/40 bg-white px-6 py-12 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-abn-teal-text">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <h2 className="text-base font-semibold text-abn-navy">{title}</h2>
      {children ? <div className="max-w-md space-y-3 text-sm font-light text-muted-foreground">{children}</div> : null}
    </div>
  );
}
