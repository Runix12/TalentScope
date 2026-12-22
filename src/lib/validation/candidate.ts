import { z } from "zod";

import { IMPORT_ORIGINS } from "@/lib/sourcing/adapter";
import { languageSchema, regionSchema, uuidSchema } from "@/lib/validation/common";

/**
 * How a manually entered profile reached the recruiter. Stored as the
 * candidate_sources.provider of the manual source record (provenance).
 */
export const manualOriginSchema = z.enum([
  "direct_application",
  "referral",
  "recruiter_network",
  "event",
  "other_manual",
]);
export type ManualOrigin = z.infer<typeof manualOriginSchema>;

export const MANUAL_ORIGIN_LABELS: Record<ManualOrigin, string> = {
  direct_application: "Direct application",
  referral: "Referral",
  recruiter_network: "Recruiter's own network",
  event: "Event or job fair",
  other_manual: "Other (entered manually)",
};

/** Human-readable label for any provider value, including future source adapters. */
export function providerLabel(provider: string): string {
  return (
    (MANUAL_ORIGIN_LABELS as Record<string, string>)[provider] ??
    (IMPORT_ORIGINS as Record<string, string>)[provider] ??
    provider.replace(/_/g, " ")
  );
}

const optionalText = (max: number) => z.string().trim().max(max).optional();

/** Recruiter-entered candidate. Anything not known stays empty (stored as null = unknown). */
export const candidateInputSchema = z.object({
  fullName: z.string().trim().min(1, "Enter the candidate's name.").max(200),
  headline: optionalText(200),
  currentCompany: optionalText(200),
  location: optionalText(120),
  region: regionSchema.optional(),
  email: z.email("Enter a valid e-mail address.").max(254).toLowerCase().optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()./-]{6,30}$/, "Enter a valid phone number, e.g. +32 470 12 34 56.")
    .optional(),
  languages: z.array(languageSchema).max(4).default([]),
  profileUrl: z
    .url({ protocol: /^https$/, message: "Enter a full https:// link." })
    .max(500)
    .optional(),
  profileSummary: optionalText(5000),
});
export type CandidateInput = z.infer<typeof candidateInputSchema>;

export const newCandidateSchema = candidateInputSchema.extend({
  origin: manualOriginSchema,
  confirmDuplicate: z.literal("yes").optional(),
});

const dateString = z.iso.date({ message: "Use a valid date." }).optional();

export const experienceInputSchema = z
  .object({
    candidateId: uuidSchema,
    employer: optionalText(200),
    title: optionalText(200),
    startDate: dateString,
    endDate: dateString,
  })
  .refine((v) => v.employer || v.title, {
    message: "Enter an employer or a job title.",
    path: ["employer"],
  })
  .refine((v) => !v.startDate || !v.endDate || v.endDate >= v.startDate, {
    message: "The end date is before the start date.",
    path: ["endDate"],
  });

export const educationInputSchema = z
  .object({
    candidateId: uuidSchema,
    institution: optionalText(200),
    qualification: optionalText(200),
    field: optionalText(200),
    startDate: dateString,
    endDate: dateString,
  })
  .refine((v) => v.institution || v.qualification, {
    message: "Enter an institution or a qualification.",
    path: ["institution"],
  })
  .refine((v) => !v.startDate || !v.endDate || v.endDate >= v.startDate, {
    message: "The end date is before the start date.",
    path: ["endDate"],
  });

export const skillInputSchema = z.object({
  candidateId: uuidSchema,
  skill: z.string().trim().min(1, "Enter a skill.").max(120),
  evidence: optionalText(1000),
});

export const VERIFICATION_LABELS = {
  unverified: "Unverified",
  source_verified: "Verified by source",
  recruiter_verified: "Verified by recruiter",
} as const;

/**
 * ILIKE pattern that finds a name regardless of accents: letters that often
 * carry diacritics in Belgian/European names become single-character
 * wildcards. Results must still be confirmed with {@link duplicateKey}.
 */
export function accentInsensitiveNamePattern(fullName: string): string {
  return fullName
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\\%_]/g, (ch) => `\\${ch}`)
    .replace(/[aceinosuyz]/gi, "_");
}

/** Normalized name + company key used for the soft duplicate warning. */
export function duplicateKey(fullName: string, company?: string | null): string {
  const norm = (v: string) =>
    v
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  return `${norm(fullName)}|${norm(company ?? "")}`;
}
