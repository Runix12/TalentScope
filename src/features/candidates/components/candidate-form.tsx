"use client";

import Link from "next/link";

import { ActionForm } from "@/components/forms/action-form";
import { Field, fieldProps, selectClassName, textareaClassName } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/actions";
import { MANUAL_ORIGIN_LABELS } from "@/lib/validation/candidate";
import { LANGUAGE_LABELS, REGION_LABELS, type Language, type Region } from "@/lib/validation/common";

export interface CandidateFormValues {
  id?: string;
  fullName: string;
  headline: string;
  currentCompany: string;
  location: string;
  region: Region | "";
  email: string;
  phone: string;
  languages: Language[];
  profileUrl: string;
  profileSummary: string;
}

export function CandidateForm({
  action,
  values,
  cancelHref,
}: {
  action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>;
  values: CandidateFormValues;
  cancelHref: string;
}) {
  const isNew = !values.id;
  return (
    <ActionForm action={action} label={isNew ? "New candidate" : "Edit candidate"} className="space-y-6">
      {(state) => {
        const err = (name: string) => (state && !state.ok ? state.fieldErrors?.[name] : undefined);
        const possibleDuplicate = Boolean(err("confirmDuplicate"));
        return (
          <>
            {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
            <p className="text-sm font-light text-muted-foreground">
              Only record what you know from the candidate or a permitted source. Leave everything else empty: it is shown
              as Unknown.
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <Field id="fullName" label="Full name" required error={err("fullName")}>
                <Input {...fieldProps("fullName", err("fullName"))} defaultValue={values.fullName} required maxLength={200} autoComplete="off" />
              </Field>
              {isNew ? (
                <Field id="origin" label="How did this profile reach you?" required error={err("origin")} hint="Stored as the profile's source.">
                  <select {...fieldProps("origin", err("origin"), "Stored as the profile's source.")} required defaultValue="" className={selectClassName}>
                    <option value="" disabled>
                      Choose a source
                    </option>
                    {Object.entries(MANUAL_ORIGIN_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : (
                <div aria-hidden="true" className="hidden md:block" />
              )}
              <Field id="headline" label="Headline" error={err("headline")} hint="e.g. Validation engineer, pharma cleanrooms">
                <Input {...fieldProps("headline", err("headline"), "e.g. Validation engineer, pharma cleanrooms")} defaultValue={values.headline} maxLength={200} />
              </Field>
              <Field id="currentCompany" label="Current employer" error={err("currentCompany")}>
                <Input {...fieldProps("currentCompany", err("currentCompany"))} defaultValue={values.currentCompany} maxLength={200} />
              </Field>
              <Field id="email" label="E-mail" error={err("email")}>
                <Input {...fieldProps("email", err("email"))} type="email" defaultValue={values.email} maxLength={254} autoComplete="off" />
              </Field>
              <Field id="phone" label="Phone" error={err("phone")}>
                <Input {...fieldProps("phone", err("phone"))} type="tel" defaultValue={values.phone} maxLength={30} autoComplete="off" />
              </Field>
              <Field id="region" label="Region" error={err("region")}>
                <select {...fieldProps("region", err("region"))} defaultValue={values.region} className={selectClassName}>
                  <option value="">Unknown</option>
                  {Object.entries(REGION_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="location" label="Location" error={err("location")}>
                <Input {...fieldProps("location", err("location"))} defaultValue={values.location} maxLength={120} />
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
              <Field id="profileUrl" label="Profile link" error={err("profileUrl")} hint="Optional https:// link the candidate shared or a permitted source provided.">
                <Input {...fieldProps("profileUrl", err("profileUrl"), "Optional https:// link the candidate shared or a permitted source provided.")} type="url" defaultValue={values.profileUrl} maxLength={500} />
              </Field>
              <Field id="profileSummary" label="Summary" error={err("profileSummary")} className="md:col-span-2">
                <textarea {...fieldProps("profileSummary", err("profileSummary"))} defaultValue={values.profileSummary} maxLength={5000} rows={5} className={textareaClassName} />
              </Field>
            </div>

            {state && !state.ok ? (
              <div role="alert" className="space-y-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                <p>{state.error}</p>
                {possibleDuplicate ? (
                  <label className="flex items-center gap-2 text-foreground">
                    <input type="checkbox" name="confirmDuplicate" value="yes" className="size-4 accent-[var(--abn-navy)]" />
                    This is a different person — create the record anyway
                  </label>
                ) : null}
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button type="submit">{isNew ? "Create candidate" : "Save changes"}</Button>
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
