import type { ReactNode } from "react";

import { BrandLogo } from "@/components/brand/brand-logo";
import { DiamondWatermark } from "@/components/common/diamond-watermark";

/** Centered card on the brand gradient, used by sign-in and access pages. */
export function AuthFrame({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <main
      id="main-content"
      className="relative flex min-h-svh items-center justify-center overflow-hidden bg-abn-gradient p-4 sm:p-6"
    >
      <DiamondWatermark className="-top-24 -right-24 size-96 text-white" />
      <DiamondWatermark className="-bottom-32 -left-20 size-[28rem] text-white" />
      <div className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-xl sm:p-8">
        <BrandLogo priority className="mx-auto w-48" />
        <p className="mt-4 text-center font-heading text-xs font-semibold tracking-wide text-abn-teal-text uppercase">
          TalentScope
        </p>
        <h1 className="mt-1 text-center text-xl font-semibold text-abn-navy">{title}</h1>
        {description ? (
          <div className="mt-2 text-center text-sm font-light text-muted-foreground">{description}</div>
        ) : null}
        <div className="mt-6 space-y-4">{children}</div>
      </div>
    </main>
  );
}

export function MicrosoftIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 21 21" className="size-4">
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  );
}
