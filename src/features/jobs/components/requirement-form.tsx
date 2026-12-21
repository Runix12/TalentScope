"use client";

import { ActionForm } from "@/components/forms/action-form";
import { Field, fieldProps, selectClassName } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addRequirement } from "@/features/jobs/actions";
import { REQUIREMENT_TYPE_LABELS } from "@/lib/validation/job";

export function RequirementForm({ jobId }: { jobId: string }) {
  return (
    <ActionForm action={addRequirement} label="Add requirement" className="space-y-3">
      {(state) => {
        const err = (name: string) => (state && !state.ok ? state.fieldErrors?.[name] : undefined);
        return (
          <>
            <input type="hidden" name="jobId" value={jobId} />
            <div className="grid gap-3 sm:grid-cols-[1fr_10rem_6rem_auto] sm:items-end">
              <Field id="criterion" label="Requirement" error={err("criterion")}>
                <Input {...fieldProps("criterion", err("criterion"))} required maxLength={500} placeholder="e.g. 3+ years of HVAC commissioning in pharma" />
              </Field>
              <Field id="requirementType" label="Type">
                <select {...fieldProps("requirementType")} defaultValue="must" className={selectClassName}>
                  {Object.entries(REQUIREMENT_TYPE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="weight" label="Weight" error={err("weight")}>
                <Input {...fieldProps("weight", err("weight"))} type="number" min={0} max={100} step={1} placeholder="0–100" />
              </Field>
              <Button type="submit" variant="outline">
                Add
              </Button>
            </div>
            {state ? (
              <p role={state.ok ? "status" : "alert"} className={state.ok ? "text-xs text-abn-teal-text" : "text-xs text-destructive"}>
                {state.ok ? state.message : state.error}
              </p>
            ) : null}
          </>
        );
      }}
    </ActionForm>
  );
}
