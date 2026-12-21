"use client";

import { useActionState, type ReactNode } from "react";

import type { ActionResult } from "@/lib/actions";
import { cn } from "@/lib/utils";

type Action = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

/** Form bound to a server action, with an accessible success/error message. */
export function ActionForm({
  action,
  children,
  className,
  label,
}: {
  action: Action;
  /** Render function receives the last result, e.g. to show field errors. */
  children: ReactNode | ((state: ActionResult) => ReactNode);
  className?: string;
  label: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} aria-label={label} aria-busy={pending} className={cn("space-y-2", className)}>
      <fieldset disabled={pending} className="contents">
        {typeof children === "function" ? children(state) : children}
      </fieldset>
      {state && typeof children !== "function" ? (
        <p
          role={state.ok ? "status" : "alert"}
          className={cn("text-xs", state.ok ? "text-abn-teal-text" : "text-destructive")}
        >
          {state.ok ? state.message : state.error}
        </p>
      ) : null}
    </form>
  );
}

export const selectClassName =
  "h-9 rounded-md border border-input bg-white px-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50";
