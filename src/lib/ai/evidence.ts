/**
 * Evidence checks for AI output. Claude must quote its evidence; a quote that
 * does not occur in the source text is treated as unsupported and removed, so
 * no claim reaches a recruiter without traceable evidence.
 */

/** Lower-case, unify quotes/dashes, collapse whitespace. */
export function normalizeForMatch(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’‚‛`´]/g, "'")
    .replace(/[“”„‟]/g, '"')
    .replace(/[‐‑‒–—―]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** True when `quote` (at least 3 characters) occurs in `source`, ignoring case and spacing. */
export function quoteOccursIn(quote: string, source: string): boolean {
  const q = normalizeForMatch(quote).replace(/^["'.…\s]+|["'.…\s]+$/g, "");
  if (q.length < 3) return false;
  return normalizeForMatch(source).includes(q);
}

/**
 * Words that point at protected or sensitive characteristics (GDPR art. 9,
 * Belgian anti-discrimination law). AI output that mentions them is not
 * stored: such traits must never influence an assessment.
 */
const SENSITIVE_PATTERNS: readonly RegExp[] = [
  /\b(age|aged|ages|years old|young|younger|older|elderly)\b/i,
  /\b(gender|male|female|woman|women|man|men|mother|father|maternity|paternity)\b/i,
  /\b(pregnan\w*)\b/i,
  /\b(nationality|ethnic\w*|race|racial|origin|skin colou?r)\b/i,
  /\b(religio\w*|church|mosque|muslim|christian|jewish|hindu|buddhist)\b/i,
  /\b(disab\w*|handicap\w*|medical condition|health condition|illness|chronic)\b/i,
  /\b(married|marital|divorced|single parent|children|kids|family situation)\b/i,
  /\b(sexual orientation|gay|lesbian|transgender)\b/i,
  /\b(trade union|union member\w*|political)\b/i,
];

export function findSensitiveTerms(texts: readonly (string | null | undefined)[]): string[] {
  const found = new Set<string>();
  for (const text of texts) {
    if (!text) continue;
    for (const pattern of SENSITIVE_PATTERNS) {
      const match = text.match(pattern);
      if (match) found.add(match[0].toLowerCase());
    }
  }
  return [...found];
}
