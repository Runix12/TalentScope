"use client";

import { ActionForm } from "@/components/forms/action-form";
import { Field, fieldProps, selectClassName } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { importCandidates } from "@/features/sourcing/actions";
import { IMPORT_ORIGINS } from "@/lib/sourcing/adapter";

export function ImportForm({
  jobs,
  defaultJobId,
}: {
  jobs: { id: string; title: string }[];
  defaultJobId: string | null;
}) {
  return (
    <ActionForm action={importCandidates} label="Import candidates" className="space-y-5">
      {(state) => {
        const err = (name: string) => (state && !state.ok ? state.fieldErrors?.[name] : undefined);
        return (
          <>
            <Field id="jobId" label="Vacancy" required>
              <select
                {...fieldProps("jobId")}
                defaultValue={defaultJobId ?? ""}
                required
                className={selectClassName}
              >
                <option value="" disabled>
                  Choose a vacancy
                </option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              id="origin"
              label="Where does this file come from?"
              required
              error={err("origin")}
              hint="Stored with every imported profile as its source."
            >
              <select
                {...fieldProps(
                  "origin",
                  err("origin"),
                  "Stored with every imported profile as its source.",
                )}
                defaultValue=""
                required
                className={selectClassName}
              >
                <option value="" disabled>
                  Choose the origin
                </option>
                {Object.entries(IMPORT_ORIGINS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              id="note"
              label="Note (optional)"
              error={err("note")}
              hint="E.g. the event name or the contract reference of the data provider."
            >
              <Input
                {...fieldProps(
                  "note",
                  err("note"),
                  "E.g. the event name or the contract reference of the data provider.",
                )}
                maxLength={300}
              />
            </Field>
            <Field
              id="file"
              label="CSV file"
              required
              error={err("file")}
              hint="At most 500 rows and 1 MB. Comma or semicolon separated."
            >
              <Input
                {...fieldProps(
                  "file",
                  err("file"),
                  "At most 500 rows and 1 MB. Comma or semicolon separated.",
                )}
                type="file"
                accept=".csv,text/csv"
                required
              />
            </Field>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                name="confirm"
                value="yes"
                required
                aria-invalid={err("confirm") ? true : undefined}
                className="mt-0.5 size-4 shrink-0 accent-[var(--abn-navy)]"
              />
              <span>
                I confirm that this data was obtained lawfully and may be used for recruitment by
                ABN Cleanroom Technology, and that it does not come from scraping or from a platform
                whose terms forbid this use.
              </span>
            </label>
            {err("confirm") ? <p className="text-xs text-destructive">{err("confirm")}</p> : null}
            <Button type="submit">Import candidates</Button>
            {state && !state.ok ? (
              <p role="alert" className="text-sm text-destructive">
                {state.error}
              </p>
            ) : null}
          </>
        );
      }}
    </ActionForm>
  );
}
