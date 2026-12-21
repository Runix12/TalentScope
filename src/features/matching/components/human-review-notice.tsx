import { ShieldCheck } from "lucide-react";

/** Shown wherever match scores appear (blueprint §6.5, EU AI Act human oversight). */
export function HumanReviewNotice() {
  return (
    <aside
      aria-label="How to use match scores"
      className="flex gap-3 rounded-md border border-abn-steel bg-white p-3 text-xs font-light text-muted-foreground"
    >
      <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-abn-navy" />
      <p>
        Match scores support a recruiter&apos;s review; they do not predict hiring success and never
        reject, shortlist or hire anyone. Missing information counts as unknown, not as a mismatch,
        and protected characteristics are never used. Check the evidence and decide yourself.
        Recruitment AI is treated as high-risk under the EU AI Act: a compliance assessment is
        required before production use.
      </p>
    </aside>
  );
}
