"use client";

import Link from "next/link";

import { ActionForm } from "@/components/forms/action-form";
import { Field, fieldProps, selectClassName, textareaClassName } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/actions";
import { LANGUAGE_LABELS, REGION_LABELS, type Language, type Region } from "@/lib/validation/common";
import { FUNCTION_GROUP_LABELS, JOB_STATUS_LABELS, type FunctionGroup } from "@/lib/validation/job";

export interface JobFormValues {
  id?: string;
  title: string;
  functionGroup: FunctionGroup | "";
  department: string;
  description: string;
  region: Region | "";
  location: string;
  languages: Language[];
  ownerId: string;
}

export function JobForm({
  action,
  values,
  members,
  cancelHref,
}: {
  action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>;
  values: JobFormValues;
  members: { id: string; name: string }[];
  cancelHref: string;
}) {
  const isNew = !values.id;
  return (
    <ActionForm action={action} label={isNew ? "New vacancy" : "Edit vacancy"} className="space-y-6">
      {(state) => {
        const err = (name: string) => (state && !state.ok ? state.fieldErrors?.[name] : undefined);
        return (
          <>
            {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
            <div className="grid gap-4 md:grid-cols-2">
              <Field id="title" label="Job title" required error={err("title")} className="md:col-span-2">
                <Input {...fieldProps("title", err("title"))} defaultValue={values.title} required maxLength={160} />
              </Field>
              <Field id="functionGroup" label="Function group" required error={err("functionGroup")}>
                <select {...fieldProps("functionGroup", err("functionGroup"))} defaultValue={values.functionGroup} required className={selectClassName}>
                  <option value="" disabled>
                    Choose a function group
                  </option>
                  {Object.entries(FUNCTION_GROUP_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="department" label="Department" error={err("department")}>
                <Input {...fieldProps("department", err("department"))} defaultValue={values.department} maxLength={120} />
              </Field>
              <Field id="region" label="Region" error={err("region")} hint="Belgium only.">
                <select {...fieldProps("region", err("region"), "Belgium only.")} defaultValue={values.region} className={selectClassName}>
                  <option value="">Not specified</option>
                  {Object.entries(REGION_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="location" label="Location" error={err("location")} hint="City or area, e.g. Antwerp area.">
                <Input {...fieldProps("location", err("location"), "City or area, e.g. Antwerp area.")} defaultValue={values.location} maxLength={120} />
              </Field>
              <fieldset className="space-y-1.5">
                <legend className="text-sm font-medium">Languages</legend>
                <div className="flex flex-wrap gap-4 pt-1">
                  {Object.entries(LANGUAGE_LABELS).map(([value, label]) => (
                    <label key={value} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        name="languages"
                        value={value}
                        defaultChecked={values.languages.includes(value as Language)}
                        className="size-4 accent-[var(--abn-navy)]"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Field id="ownerId" label="Recruiter (owner)" error={err("ownerId")}>
                <select {...fieldProps("ownerId", err("ownerId"))} defaultValue={values.ownerId} className={selectClassName}>
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="description" label="Description" error={err("description")} className="md:col-span-2">
                <textarea {...fieldProps("description", err("description"))} defaultValue={values.description} maxLength={20000} rows={8} className={textareaClassName} />
              </Field>
              {isNew ? <input type="hidden" name="status" value="draft" /> : null}
            </div>

            {state && !state.ok ? (
              <p role="alert" className="text-sm text-destructive">
                {state.error}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button type="submit">{isNew ? `Create vacancy (${JOB_STATUS_LABELS.draft.toLowerCase()})` : "Save changes"}</Button>
              <Button asChild variant="ghost">
                <Link href={cancelHref}>Cancel</Link>
              </Button>
            </div>
          </>
        );
      }}
    </ActionForm>
  );
}
