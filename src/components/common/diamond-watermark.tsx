import { cn } from "@/lib/utils";

/** ABN diamond watermark: rotated square outline at low opacity, behind content. */
export function DiamondWatermark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 400"
      className={cn("pointer-events-none absolute opacity-15", className)}
    >
      <rect
        x="100"
        y="100"
        width="200"
        height="200"
        rx="4"
        transform="rotate(45 200 200)"
        fill="none"
        stroke="currentColor"
        strokeWidth="8"
      />
    </svg>
  );
}
