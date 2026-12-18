---
name: data-quality
description: Implement normalization, provenance, deduplication and freshness checks for candidate data in TalentScope. Use when importing, merging or updating candidate records or sources.
---

# Data quality

- One canonical candidate per person per organization; source records attach to it (`candidate_sources`).
- Every imported fact keeps provenance: provider, reference, `collected_at`, `last_checked_at`, permitted-use metadata.
- Deduplicate before insert (source reference uniqueness, then normalized name + employer + location heuristics flagged for recruiter review — never silent merges of uncertain matches).
- Imports are idempotent: a retried run must not create duplicates.
- Normalize locations to Belgian regions/provinces where evidence exists; otherwise unknown.
- Support source-level deletion and update requests (GDPR); deleting a source removes facts that only it supported.
- Track freshness and surface stale profiles.
