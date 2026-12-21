import type { Language, Region } from "@/lib/validation/common";

/**
 * Provider-neutral source adapter (blueprint §3.2). Every integration — a
 * licensed data provider's API or a controlled file import — turns its own
 * format into {@link NormalizedProfile}s plus provenance. The import engine
 * never depends on a provider's response format.
 */

export interface NormalizedProfile {
  fullName: string;
  email: string | null;
  phone: string | null;
  headline: string | null;
  currentTitle: string | null;
  currentCompany: string | null;
  location: string | null;
  region: Region | null;
  languages: Language[];
  profileUrl: string | null;
  skills: string[];
  /** Stable identifier of this person at the source (provider id, export row key). */
  sourceReference: string;
}

export type AdapterRow =
  | { row: number; ok: true; profile: NormalizedProfile; warnings: string[] }
  | { row: number; ok: false; error: string };

export interface AdapterResult {
  rows: AdapterRow[];
  /** Problems with the input as a whole (e.g. missing name column). */
  errors: string[];
  /** Columns that were recognised, for the run log. */
  columns: string[];
}

export interface SourceAdapter<Input> {
  /** Stored as sourcing_runs.source and candidate_sources.provider. */
  id: string;
  label: string;
  kind: "file_import" | "api";
  read(input: Input): AdapterResult;
}

/**
 * Where an imported file came from. The recruiter must declare it; it is
 * stored with every profile as permitted-use metadata. LinkedIn exports are
 * deliberately not offered: LinkedIn data only enters through an approved
 * integration (see blueprint §3.1), never through a file.
 */
export const IMPORT_ORIGINS = {
  ats_export: "Export from our applicant tracking system (applications)",
  event_attendees: "Event or job-fair contact list shared with permission",
  referral_list: "Referral list from employees",
  licensed_provider_export: "Export from a contracted data provider (recruitment use allowed)",
  recruiter_contact_list: "Recruiter's own contact list",
} as const;
export type ImportOrigin = keyof typeof IMPORT_ORIGINS;

export const MAX_IMPORT_ROWS = 500;
export const MAX_IMPORT_BYTES = 1_000_000;
