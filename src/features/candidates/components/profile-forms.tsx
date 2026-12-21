"use client";

import { useState } from "react";

import { ActionForm } from "@/components/forms/action-form";
import { Field, fieldProps } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addEducation, addExperience, addSkill, deleteCandidate } from "@/features/candidates/actions";
import type { ActionResult } from "@/lib/actions";

function Feedback({ state }: { state: ActionResult }) {
  if (!state) return null;
  return (
    <p role={state.ok ? "status" : "alert"} className={state.ok ? "text-xs text-abn-teal-text" : "text-xs text-destructive"}>
      {state.ok ? state.message : state.error}
    </p>
  );
}

/** Collapsible add form: keeps the profile readable until a recruiter adds something. */
function AddPanel({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        {label}
      </Button>
    );
  }
  return <div className="rounded-md border bg-muted/40 p-3">{children}</div>;
}

export function ExperienceForm({ candidateId }: { candidateId: string }) {
  return (
    <AddPanel label="Add work experience">
      <ActionForm action={addExperience} label="Add work experience" className="space-y-3">
        {(state) => {
          const err = (n: string) => (state && !state.ok ? state.fieldErrors?.[n] : undefined);
          return (
            <>
              <input type="hidden" name="candidateId" value={candidateId} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id="employer" label="Employer" error={err("employer")}>
                  <Input {...fieldProps("employer", err("employer"))} maxLength={200} />
                </Field>
                <Field id="title" label="Job title" error={err("title")}>
                  <Input {...fieldProps("title", err("title"))} maxLength={200} />
                </Field>
                <Field id="startDate" label="From" error={err("startDate")}>
                  <Input {...fieldProps("startDate", err("startDate"))} type="date" />
                </Field>
                <Field id="endDate" label="Until (empty = current)" error={err("endDate")}>
                  <Input {...fieldProps("endDate", err("endDate"))} type="date" />
                </Field>
              </div>
              <Button type="submit" size="sm">Save experience</Button>
              <Feedback state={state} />
            </>
          );
        }}
      </ActionForm>
    </AddPanel>
  );
}

export function EducationForm({ candidateId }: { candidateId: string }) {
  return (
    <AddPanel label="Add education">
      <ActionForm action={addEducation} label="Add education" className="space-y-3">
        {(state) => {
          const err = (n: string) => (state && !state.ok ? state.fieldErrors?.[n] : undefined);
          return (
            <>
              <input type="hidden" name="candidateId" value={candidateId} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id="institution" label="Institution" error={err("institution")}>
                  <Input {...fieldProps("institution", err("institution"))} maxLength={200} />
                </Field>
                <Field id="qualification" label="Qualification" error={err("qualification")}>
                  <Input {...fieldProps("qualification", err("qualification"))} maxLength={200} />
                </Field>
                <Field id="field" label="Field of study" error={err("field")}>
                  <Input {...fieldProps("field", err("field"))} maxLength={200} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field id="eduStart" label="From" error={err("startDate")}>
                    <Input id="eduStart" name="startDate" type="date" />
                  </Field>
                  <Field id="eduEnd" label="Until" error={err("endDate")}>
                    <Input id="eduEnd" name="endDate" type="date" />
                  </Field>
                </div>
              </div>
              <Button type="submit" size="sm">Save education</Button>
              <Feedback state={state} />
            </>
          );
        }}
      </ActionForm>
    </AddPanel>
  );
}

export function SkillForm({ candidateId }: { candidateId: string }) {
  return (
    <ActionForm action={addSkill} label="Add skill" className="space-y-2">
      {(state) => {
        const err = (n: string) => (state && !state.ok ? state.fieldErrors?.[n] : undefined);
        return (
          <>
            <input type="hidden" name="candidateId" value={candidateId} />
            <div className="grid gap-3 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
              <Field id="skill" label="Skill" error={err("skill")}>
                <Input {...fieldProps("skill", err("skill"))} required maxLength={120} placeholder="e.g. GMP Annex 1" />
              </Field>
              <Field id="evidence" label="Evidence (where does this come from?)" error={err("evidence")}>
                <Input {...fieldProps("evidence", err("evidence"))} maxLength={1000} placeholder="e.g. mentioned in intake call" />
              </Field>
              <Button type="submit" size="sm" variant="outline">
                Add skill
              </Button>
            </div>
            <Feedback state={state} />
          </>
        );
      }}
    </ActionForm>
  );
}

export function DeleteCandidateForm({ candidateId, fullName }: { candidateId: string; fullName: string }) {
  return (
    <AddPanel label="Delete candidate…">
      <ActionForm action={deleteCandidate} label="Delete candidate" className="space-y-3">
        {(state) => (
          <>
            <input type="hidden" name="id" value={candidateId} />
            <p className="text-sm">
              This permanently deletes <strong className="font-semibold">{fullName}</strong> with all sources, experience,
              pipeline steps, activities and tasks. It cannot be undone. The audit log records that the record was deleted.
            </p>
            <Field id="confirm" label='Type "delete" to confirm' error={state && !state.ok ? state.fieldErrors?.confirm ?? state.error : undefined}>
              <Input {...fieldProps("confirm")} autoComplete="off" className="max-w-48" />
            </Field>
            <Button type="submit" variant="destructive" size="sm">
              Delete permanently
            </Button>
          </>
        )}
      </ActionForm>
    </AddPanel>
  );
}
