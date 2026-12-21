import { createHash } from "node:crypto";

import type { CandidateField } from "@/lib/ai/schemas";
import {
  LANGUAGE_LABELS,
  REGION_LABELS,
  type Language,
  type Region,
} from "@/lib/validation/common";
import { FUNCTION_GROUP_LABELS, type FunctionGroup } from "@/lib/validation/job";

/**
 * Builds the exact text sent to Claude. Deliberately left out of every prompt:
 * the candidate's name, e-mail, phone, profile link and any free-text field
 * that is not professional information (data minimisation; no protected traits).
 */

export interface JobForAi {
  title: string;
  functionGroup: FunctionGroup;
  department: string | null;
  region: Region | null;
  location: string | null;
  languages: Language[];
  description: string | null;
  requirements: { id: string; criterion: string; type: "must" | "nice" }[];
}

export interface CandidateForAi {
  headline: string | null;
  currentCompany: string | null;
  location: string | null;
  region: Region | null;
  languages: Language[];
  profileSummary: string | null;
  experience: {
    title: string | null;
    employer: string | null;
    startDate: string | null;
    endDate: string | null;
  }[];
  education: { qualification: string | null; field: string | null; institution: string | null }[];
  skills: { skill: string; evidence: string | null }[];
}

/** Candidate facts per field, as text the model may quote and we can check. */
export function candidateFacts(c: CandidateForAi): Record<CandidateField, string> {
  const period = (s: string | null, e: string | null) =>
    s || e ? ` (${s ?? "?"} – ${e ?? "present"})` : "";
  return {
    headline: c.headline ?? "",
    currentCompany: c.currentCompany ?? "",
    location: c.location ?? "",
    region: c.region ? REGION_LABELS[c.region] : "",
    languages: c.languages.map((l) => LANGUAGE_LABELS[l]).join(", "),
    experience: c.experience
      .map(
        (e) =>
          `- ${e.title ?? "Title unknown"}${e.employer ? ` at ${e.employer}` : ""}${period(e.startDate, e.endDate)}`,
      )
      .join("\n"),
    education: c.education
      .map(
        (e) =>
          `- ${[e.qualification, e.field].filter(Boolean).join(", ") || "Qualification unknown"}${e.institution ? ` at ${e.institution}` : ""}`,
      )
      .join("\n"),
    skills: c.skills
      .map((s) => `- ${s.skill}${s.evidence ? ` (evidence: ${s.evidence})` : ""}`)
      .join("\n"),
    summary: c.profileSummary ?? "",
  };
}

const UNKNOWN = "(unknown — not in the profile)";

export function buildMatchInput(job: JobForAi, candidate: CandidateForAi): string {
  const facts = candidateFacts(candidate);
  const section = (field: CandidateField, label: string) =>
    `<${field} label="${label}">\n${facts[field] || UNKNOWN}\n</${field}>`;
  return [
    "<vacancy>",
    `Title: ${job.title}`,
    `Function group: ${FUNCTION_GROUP_LABELS[job.functionGroup]}`,
    `Department: ${job.department ?? "unknown"}`,
    `Location: ${[job.location, job.region ? REGION_LABELS[job.region] : null].filter(Boolean).join(", ") || "unknown"}, Belgium`,
    `Required languages: ${job.languages.map((l) => LANGUAGE_LABELS[l]).join(", ") || "none specified"}`,
    "Recruiter-approved requirements:",
    ...job.requirements.map(
      (r) => `- [${r.id}] (${r.type === "must" ? "must-have" : "nice-to-have"}) ${r.criterion}`,
    ),
    "Description:",
    job.description ?? "(no description)",
    "</vacancy>",
    "",
    "<candidate_profile>",
    section("headline", "Headline"),
    section("currentCompany", "Current employer"),
    section("location", "Location"),
    section("region", "Region"),
    section("languages", "Languages"),
    section("experience", "Work experience"),
    section("education", "Education"),
    section("skills", "Skills"),
    section("summary", "Profile summary"),
    "</candidate_profile>",
  ].join("\n");
}

export function buildJobAnalysisInput(
  job: Pick<
    JobForAi,
    "title" | "functionGroup" | "department" | "region" | "location" | "languages" | "description"
  >,
): string {
  return [
    `Title entered by the recruiter: ${job.title}`,
    `Function group chosen by the recruiter: ${FUNCTION_GROUP_LABELS[job.functionGroup]}`,
    `Department: ${job.department ?? "unknown"}`,
    `Location: ${[job.location, job.region ? REGION_LABELS[job.region] : null].filter(Boolean).join(", ") || "unknown"}, Belgium`,
    `Languages entered by the recruiter: ${job.languages.map((l) => LANGUAGE_LABELS[l]).join(", ") || "none"}`,
    "",
    "<vacancy_text>",
    job.description ?? "",
    "</vacancy_text>",
  ].join("\n");
}

/** Fingerprint of everything that determined an assessment (input + prompt + model). */
export function inputHash(parts: {
  input: string;
  promptVersion: string;
  schemaVersion: string;
}): string {
  return createHash("sha256")
    .update(JSON.stringify([parts.promptVersion, parts.schemaVersion, parts.input]))
    .digest("hex");
}
