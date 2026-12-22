import { duplicateKey } from "@/lib/validation/candidate";

import type { NormalizedProfile } from "./adapter";

/**
 * Deduplication against the central candidate database (blueprint §3.2):
 * exact identifiers decide automatically; a matching name alone never does —
 * those rows go to a recruiter for review and nothing is created.
 */

export interface ExistingCandidate {
  id: string;
  fullName: string;
  currentCompany: string | null;
  email: string | null;
}

export interface DedupeIndex {
  /** `${provider}|${source_reference}` → candidate id */
  bySource: Map<string, string>;
  /** lower-case e-mail → candidate id */
  byEmail: Map<string, string>;
  /** folded name → candidates with that name */
  byName: Map<string, ExistingCandidate[]>;
}

export type DedupeDecision =
  | { kind: "new" }
  | { kind: "duplicate"; candidateId: string; by: "source" | "email" }
  | { kind: "needs_review"; candidates: ExistingCandidate[]; sameCompany: boolean };

const nameKey = (fullName: string) => duplicateKey(fullName).split("|")[0]!;

export function buildDedupeIndex(
  candidates: ExistingCandidate[],
  sources: { provider: string; sourceReference: string; candidateId: string }[],
): DedupeIndex {
  const index: DedupeIndex = { bySource: new Map(), byEmail: new Map(), byName: new Map() };
  for (const c of candidates) addToIndex(index, c);
  for (const s of sources) index.bySource.set(`${s.provider}|${s.sourceReference}`, s.candidateId);
  return index;
}

export function addToIndex(
  index: DedupeIndex,
  c: ExistingCandidate,
  source?: { provider: string; sourceReference: string },
) {
  if (c.email) index.byEmail.set(c.email.toLowerCase(), c.id);
  const key = nameKey(c.fullName);
  const list = index.byName.get(key) ?? [];
  if (!list.some((x) => x.id === c.id)) list.push(c);
  index.byName.set(key, list);
  if (source) index.bySource.set(`${source.provider}|${source.sourceReference}`, c.id);
}

export function classifyProfile(
  profile: NormalizedProfile,
  provider: string,
  index: DedupeIndex,
): DedupeDecision {
  const bySource = index.bySource.get(`${provider}|${profile.sourceReference}`);
  if (bySource) return { kind: "duplicate", candidateId: bySource, by: "source" };
  const byEmail = profile.email ? index.byEmail.get(profile.email.toLowerCase()) : undefined;
  if (byEmail) return { kind: "duplicate", candidateId: byEmail, by: "email" };
  const sameName = index.byName.get(nameKey(profile.fullName)) ?? [];
  if (sameName.length) {
    const full = duplicateKey(profile.fullName, profile.currentCompany);
    const sameCompany = sameName.some((c) => duplicateKey(c.fullName, c.currentCompany) === full);
    return { kind: "needs_review", candidates: sameName.slice(0, 5), sameCompany };
  }
  return { kind: "new" };
}
