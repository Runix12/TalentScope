import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/** Card title rendered as a real heading (shadcn's CardTitle is a div). */
export function CardHeading({ className, ...props }: ComponentProps<"h2">) {
  return (
    <h2
      data-slot="card-title"
      className={cn("font-heading text-base leading-none font-semibold text-primary", className)}
      {...props}
    />
  );
}
