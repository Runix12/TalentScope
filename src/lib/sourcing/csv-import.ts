import { createHash } from "node:crypto";

import { z } from "zod";

import { findSensitiveTerms } from "@/lib/ai/evidence";
import type { Language, Region } from "@/lib/validation/common";

import type { AdapterResult, AdapterRow, NormalizedProfile, SourceAdapter } from "./adapter";
import { MAX_IMPORT_ROWS } from "./adapter";
import { parseCsv } from "./csv";

/**
 * Controlled CSV import: the first source adapter. Column names are matched
 * case- and accent-insensitively in English, Dutch and French. Columns that
 * are not recognised are ignored and never stored — in particular nothing
 * like date of birth, nationality or photos.
 */

const FIELD_ALIASES = {
  fullName: ["full name", "name", "naam", "volledige naam", "nom complet", "nom"],
  firstName: ["first name", "voornaam", "prenom", "given name"],
  lastName: ["last name", "achternaam", "familienaam", "nom de famille", "surname", "family name"],
  email: ["email", "e-mail", "email address", "e-mailadres", "adresse e-mail", "courriel"],
  phone: ["phone", "telephone", "telefoon", "gsm", "mobile", "telefoonnummer"],
  headline: ["headline", "profile headline", "kopregel"],
  currentTitle: ["current title", "title", "job title", "functie", "fonction", "position"],
  currentCompany: [
    "current company",
    "company",
    "employer",
    "bedrijf",
    "werkgever",
    "entreprise",
    "employeur",
  ],
  location: ["location", "city", "locatie", "stad", "woonplaats", "ville", "localite"],
  region: ["region", "regio", "gewest"],
  languages: ["languages", "talen", "langues", "language"],
  profileUrl: ["profile url", "url", "profile", "profiel", "profil", "website"],
  skills: ["skills", "vaardigheden", "competences", "competencies"],
  externalId: ["id", "external id", "reference", "referentie", "source id", "candidate id"],
} as const;
type Field = keyof typeof FIELD_ALIASES;

const fold = (v: string) =>
  v
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[_\s]+/g, " ")
    .trim();

const REGION_VALUES: Record<string, Region> = {
  flanders: "flanders",
  vlaanderen: "flanders",
  flandre: "flanders",
  "vlaams gewest": "flanders",
  brussels: "brussels",
  brussel: "brussels",
  bruxelles: "brussels",
  "brussels-capital region": "brussels",
  "brussels capital region": "brussels",
  wallonia: "wallonia",
  wallonie: "wallonia",
  "waals gewest": "wallonia",
};

const LANGUAGE_VALUES: Record<string, Language> = {
  nl: "nl",
  dutch: "nl",
  nederlands: "nl",
  neerlandais: "nl",
  vlaams: "nl",
  fr: "fr",
  french: "fr",
  frans: "fr",
  francais: "fr",
  en: "en",
  english: "en",
  engels: "en",
  anglais: "en",
  de: "de",
  german: "de",
  duits: "de",
  allemand: "de",
};

const emailSchema = z.email().max(254);
const phoneSchema = z.string().regex(/^\+?[0-9 ()./-]{6,30}$/);
const urlSchema = z.url({ protocol: /^https$/ }).max(500);

function clip(value: string | undefined, max: number): string | null {
  const v = value?.replace(/\s+/g, " ").trim() ?? "";
  return v ? v.slice(0, max) : null;
}

function splitList(value: string | undefined): string[] {
  return (value ?? "")
    .split(/[;,|/\n]/)
    .map((v) => v.trim())
    .filter(Boolean);
}

export function referenceFor(input: {
  externalId: string | null;
  email: string | null;
  fullName: string;
  currentCompany: string | null;
  profileUrl: string | null;
}): string {
  if (input.externalId) return `id:${input.externalId.slice(0, 200)}`;
  if (input.email) return `email:${input.email}`;
  const key = [input.fullName, input.currentCompany ?? "", input.profileUrl ?? ""]
    .map(fold)
    .join("|");
  return `hash:${createHash("sha256").update(key).digest("hex").slice(0, 32)}`;
}

function mapColumns(headers: string[]): Partial<Record<Field, number>> {
  const map: Partial<Record<Field, number>> = {};
  headers.forEach((header, index) => {
    const h = fold(header);
    for (const [field, aliases] of Object.entries(FIELD_ALIASES) as [Field, readonly string[]][]) {
      if (map[field] === undefined && aliases.includes(h)) {
        map[field] = index;
        break;
      }
    }
  });
  return map;
}

function readRow(
  cells: string[],
  columns: Partial<Record<Field, number>>,
  row: number,
): AdapterRow {
  const cell = (f: Field) => (columns[f] === undefined ? undefined : cells[columns[f]!]);
  const warnings: string[] = [];

  const fullName =
    clip(cell("fullName"), 200) ??
    clip([cell("firstName"), cell("lastName")].filter(Boolean).join(" "), 200);
  if (!fullName) return { row, ok: false, error: "No name." };

  let email = clip(cell("email"), 254)?.toLowerCase() ?? null;
  if (email && !emailSchema.safeParse(email).success) {
    warnings.push("E-mail address ignored (not valid).");
    email = null;
  }
  let phone = clip(cell("phone"), 30);
  if (phone && !phoneSchema.safeParse(phone).success) {
    warnings.push("Phone number ignored (not valid).");
    phone = null;
  }
  let profileUrl = clip(cell("profileUrl"), 500);
  if (profileUrl && !urlSchema.safeParse(profileUrl).success) {
    warnings.push("Profile link ignored (needs https://).");
    profileUrl = null;
  }

  const regionRaw = clip(cell("region"), 60);
  const region = regionRaw ? (REGION_VALUES[fold(regionRaw)] ?? null) : null;
  if (regionRaw && !region)
    warnings.push(`Region "${regionRaw}" not recognised; stored as unknown.`);

  const languages: Language[] = [];
  for (const value of splitList(cell("languages"))) {
    const lang = LANGUAGE_VALUES[fold(value)];
    if (lang && !languages.includes(lang)) languages.push(lang);
  }

  const skills = [...new Set(splitList(cell("skills")).map((s) => s.slice(0, 120)))].slice(0, 30);
  const headline = clip(cell("headline"), 200);
  const currentTitle = clip(cell("currentTitle"), 200);
  const currentCompany = clip(cell("currentCompany"), 200);

  // Free-text fields must not carry protected characteristics into the CRM.
  const sensitive = findSensitiveTerms([headline ?? "", currentTitle ?? "", ...skills]);
  if (sensitive.length) {
    return {
      row,
      ok: false,
      error:
        "Contains terms about protected characteristics; not imported. Remove them and import again.",
    };
  }

  const profile: NormalizedProfile = {
    fullName,
    email,
    phone,
    headline: headline ?? currentTitle,
    currentTitle,
    currentCompany,
    location: clip(cell("location"), 120),
    region,
    languages,
    profileUrl,
    skills,
    sourceReference: referenceFor({
      externalId: clip(cell("externalId"), 200),
      email,
      fullName,
      currentCompany,
      profileUrl,
    }),
  };
  return { row, ok: true, profile, warnings };
}

export const csvImportAdapter: SourceAdapter<string> = {
  id: "csv_import",
  label: "Controlled file import (CSV)",
  kind: "file_import",
  read(text: string): AdapterResult {
    const table = parseCsv(text);
    const columns = mapColumns(table.headers);
    const recognised = (Object.keys(columns) as Field[]).sort();
    const errors: string[] = [];
    if (
      columns.fullName === undefined &&
      columns.firstName === undefined &&
      columns.lastName === undefined
    ) {
      errors.push(
        'The file needs a name column (e.g. "Full name", or "First name" and "Last name").',
      );
    }
    if (table.rows.length === 0) errors.push("The file contains no rows.");
    if (table.rows.length > MAX_IMPORT_ROWS) {
      errors.push(
        `The file has ${table.rows.length} rows; the maximum per import is ${MAX_IMPORT_ROWS}.`,
      );
    }
    if (errors.length) return { rows: [], errors, columns: recognised };
    // Row numbers follow the spreadsheet: the header is row 1.
    return {
      rows: table.rows.map((cells, i) => readRow(cells, columns, i + 2)),
      errors,
      columns: recognised,
    };
  },
};
