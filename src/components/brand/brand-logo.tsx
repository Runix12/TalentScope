import Image from "next/image";

import { cn } from "@/lib/utils";

/**
 * Official ABN Cleanroom Technology logo (public/brand/logo-color.svg), used
 * as-is on light backgrounds. Never recolour, stretch or redraw it.
 */
export function BrandLogo({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/brand/logo-color.svg"
      alt="ABN Cleanroom Technology"
      width={2600}
      height={800}
      priority={priority}
      unoptimized
      className={cn("h-auto w-full object-contain", className)}
    />
  );
}

/**
 * Square mark: a viewBox crop of the official logo file (public/brand/logo-mark.svg),
 * for space-constrained placements such as the collapsed sidebar.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <Image
      src="/brand/logo-mark.svg"
      alt="ABN Cleanroom Technology"
      width={790}
      height={790}
      unoptimized
      className={cn("aspect-square object-contain", className)}
    />
  );
}
