"use client";

import { RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Error boundary for application pages. Shows a short message and the error
 * reference only; details stay in the server logs, never in the browser.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div role="alert" className="mx-auto max-w-lg space-y-4 rounded-lg border bg-white p-6 text-sm">
      <h1 className="font-heading text-lg font-semibold text-abn-navy">Something went wrong</h1>
      <p className="font-light">
        This page could not be loaded. Nothing was changed. Try again; if the problem stays, give
        the reference below to an administrator.
      </p>
      {error.digest ? (
        <p className="font-mono text-xs text-muted-foreground">Reference: {error.digest}</p>
      ) : null}
      <Button type="button" variant="outline" onClick={reset}>
        <RotateCcw aria-hidden="true" />
        Try again
      </Button>
    </div>
  );
}
