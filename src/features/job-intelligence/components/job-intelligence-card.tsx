import { Sparkles, TriangleAlert } from "lucide-react";

import { CardHeading } from "@/components/common/card-heading";
import { ActionForm } from "@/components/forms/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { analyzeJobWithAi, applyJobAnalysis } from "@/features/job-intelligence/actions";
import {
  MIN_DESCRIPTION_FOR_ANALYSIS,
  type StoredJobAnalysis,
} from "@/features/job-intelligence/queries.server";
import { formatDateTime } from "@/lib/format";
import { LANGUAGE_LABELS } from "@/lib/validation/common";
import { FUNCTION_GROUP_LABELS, REQUIREMENT_TYPE_LABELS } from "@/lib/validation/job";

const SENIORITY_LABELS = {
  junior: "Junior",
  medior: "Medior",
  senior: "Senior",
  lead: "Lead",
  unknown: "Unknown",
} as const;

const TRAVEL_LABELS = {
  none: "No travel",
  occasional: "Occasional travel",
  frequent: "Frequent travel",
  unknown: "Unknown",
} as const;

const checkboxClass = "mt-0.5 size-4 shrink-0 accent-[var(--abn-navy)]";

function Quote({ children }: { children: string }) {
  return (
    <q className="block border-l-2 border-abn-pale-teal pl-2 text-xs font-light text-muted-foreground italic">
      {children}
    </q>
  );
}

function KeywordGroup({
  legend,
  terms,
  selected,
  disabled,
}: {
  legend: string;
  terms: string[];
  selected: (term: string) => boolean;
  disabled: boolean;
}) {
  if (!terms.length) return null;
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-xs font-semibold text-primary">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {terms.map((term) => (
          <label
            key={term}
            className="inline-flex items-center gap-1.5 rounded-full border bg-white px-2.5 py-1 text-xs has-[:checked]:border-abn-teal has-[:checked]:bg-secondary"
          >
            <input
              type="checkbox"
              name="keyword"
              value={term}
              defaultChecked={selected(term)}
              disabled={disabled}
              className="size-3.5 accent-[var(--abn-navy)]"
            />
            {term}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Job Intelligence (blueprint §6.1): AI proposals for a vacancy, shown with
 * their evidence. Nothing is applied until a recruiter selects and approves it.
 */
export function JobIntelligenceCard({
  jobId,
  canWrite,
  aiAvailable,
  descriptionLength,
  stored,
  existingCriteria,
  sourcingKeywords,
}: {
  jobId: string;
  canWrite: boolean;
  aiAvailable: boolean;
  descriptionLength: number;
  stored: StoredJobAnalysis | null;
  existingCriteria: string[];
  sourcingKeywords: string[];
}) {
  const canRun = canWrite && aiAvailable && descriptionLength >= MIN_DESCRIPTION_FOR_ANALYSIS;
  const runForm = canRun ? (
    <ActionForm action={analyzeJobWithAi} label="Analyse vacancy with AI">
      <input type="hidden" name="jobId" value={jobId} />
      <Button type="submit" size="sm" variant={stored ? "outline" : "default"}>
        <Sparkles aria-hidden="true" />
        {stored ? "Run analysis again" : "Analyse vacancy with AI"}
      </Button>
    </ActionForm>
  ) : null;

  let blocker: string | null = null;
  if (!aiAvailable) blocker = "AI analysis is not configured on this server.";
  else if (canWrite && descriptionLength < MIN_DESCRIPTION_FOR_ANALYSIS)
    blocker = `Add a description of at least ${MIN_DESCRIPTION_FOR_ANALYSIS} characters to analyse this vacancy.`;

  const existing = new Set(existingCriteria.map((c) => c.trim().toLowerCase()));
  const approved = new Set(sourcingKeywords.map((k) => k.toLowerCase()));
  const selectedKeyword = (term: string) =>
    sourcingKeywords.length === 0 || approved.has(term.toLowerCase());
  const a = stored?.analysis;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <CardHeading>Job Intelligence</CardHeading>
            <CardDescription>
              AI proposals for requirements and sourcing terms, each with the sentence from the
              vacancy it is based on. They are suggestions: nothing changes until you approve it.
            </CardDescription>
          </div>
          {runForm}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {blocker ? <p className="text-sm font-light text-muted-foreground">{blocker}</p> : null}
        {!stored || !a ? (
          !blocker ? (
            <p className="text-sm font-light text-muted-foreground">
              {canWrite
                ? "No analysis yet."
                : "No analysis yet. A recruiter can analyse this vacancy."}
            </p>
          ) : null
        ) : (
          <>
            <p className="text-xs text-muted-foreground">
              Analysed {formatDateTime(stored.createdAt)}
              {stored.createdByName ? ` by ${stored.createdByName}` : ""} · model {stored.model} ·
              prompt {stored.promptVersion}
            </p>
            {!stored.current ? (
              <p
                role="note"
                className="flex items-center gap-2 rounded-md border border-abn-steel bg-muted px-3 py-2 text-sm"
              >
                <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
                The vacancy changed since this analysis. Run it again before relying on it.
              </p>
            ) : null}

            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Standard title</dt>
              <dd>{a.standardizedTitle}</dd>
              <dt className="text-muted-foreground">Function group</dt>
              <dd>
                {a.functionGroup === "unknown" ? "Unknown" : FUNCTION_GROUP_LABELS[a.functionGroup]}
              </dd>
              <dt className="text-muted-foreground">Seniority</dt>
              <dd className="space-y-1">
                <span>{SENIORITY_LABELS[a.seniority]}</span>
                {a.seniorityEvidence ? <Quote>{a.seniorityEvidence}</Quote> : null}
              </dd>
              <dt className="text-muted-foreground">Languages</dt>
              <dd className="space-y-1">
                {a.languages.length
                  ? a.languages.map((l) => (
                      <div key={l.language}>
                        {LANGUAGE_LABELS[l.language]}
                        <Quote>{l.evidence}</Quote>
                      </div>
                    ))
                  : "Unknown"}
              </dd>
              <dt className="text-muted-foreground">Travel</dt>
              <dd className="space-y-1">
                <span>{TRAVEL_LABELS[a.travel.level]}</span>
                {a.travel.evidence ? <Quote>{a.travel.evidence}</Quote> : null}
              </dd>
            </dl>

            <ActionForm
              action={applyJobAnalysis}
              label="Approve AI proposals"
              className="space-y-6"
            >
              <input type="hidden" name="jobId" value={jobId} />
              <input type="hidden" name="assessmentId" value={stored.id} />
              <fieldset className="space-y-2">
                <legend className="font-heading text-sm font-semibold text-primary">
                  Proposed requirements
                </legend>
                {a.requirements.length === 0 ? (
                  <p className="text-sm font-light text-muted-foreground">
                    The vacancy text does not state concrete requirements.
                  </p>
                ) : (
                  <ul className="divide-y rounded-md border" aria-label="Proposed requirements">
                    {a.requirements.map((r, i) => {
                      const already = existing.has(r.criterion.toLowerCase());
                      return (
                        <li key={r.criterion} className="p-3 text-sm">
                          <label className="flex items-start gap-3">
                            <input
                              type="checkbox"
                              name="requirement"
                              value={i}
                              defaultChecked={r.supported && !already}
                              disabled={!canWrite || already}
                              className={checkboxClass}
                            />
                            <span className="min-w-0 flex-1 space-y-1">
                              <span className="flex flex-wrap items-center gap-2">
                                <Badge
                                  variant={r.type === "must" ? "default" : "secondary"}
                                  className="font-normal"
                                >
                                  {REQUIREMENT_TYPE_LABELS[r.type]}
                                </Badge>
                                <span>{r.criterion}</span>
                                <span className="text-xs text-muted-foreground">{r.category}</span>
                                {already ? (
                                  <span className="text-xs text-abn-teal-text">
                                    Already on the vacancy
                                  </span>
                                ) : null}
                                {!r.supported ? (
                                  <Badge variant="outline" className="font-normal">
                                    <TriangleAlert aria-hidden="true" />
                                    Quote not found in the vacancy
                                  </Badge>
                                ) : null}
                              </span>
                              <Quote>{r.evidence}</Quote>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </fieldset>

              <fieldset className="space-y-3">
                <legend className="font-heading text-sm font-semibold text-primary">
                  Sourcing terms
                </legend>
                <p className="text-xs font-light text-muted-foreground">
                  Selected terms become the vacancy&apos;s approved sourcing keywords.
                </p>
                <KeywordGroup
                  legend="Title variants"
                  terms={[
                    ...new Set([
                      a.standardizedTitle,
                      ...a.titleVariants.nl,
                      ...a.titleVariants.fr,
                      ...a.titleVariants.en,
                    ]),
                  ]}
                  selected={selectedKeyword}
                  disabled={!canWrite}
                />
                <KeywordGroup
                  legend="Industry terms"
                  terms={a.industryTerms}
                  selected={selectedKeyword}
                  disabled={!canWrite}
                />
                <KeywordGroup
                  legend="Adjacent sectors"
                  terms={a.adjacentSectors}
                  selected={selectedKeyword}
                  disabled={!canWrite}
                />
              </fieldset>

              {a.unknowns.length ? (
                <div className="space-y-1">
                  <h3 className="font-heading text-sm font-semibold text-primary">
                    Not in the vacancy text
                  </h3>
                  <ul className="list-disc pl-5 text-sm font-light">
                    {a.unknowns.map((u) => (
                      <li key={u}>{u}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {a.removedSensitive.length ? (
                <p className="text-xs text-muted-foreground">
                  {a.removedSensitive.length} proposal
                  {a.removedSensitive.length === 1 ? " was" : "s were"} removed because{" "}
                  {a.removedSensitive.length === 1 ? "it refers" : "they refer"} to protected
                  characteristics.
                </p>
              ) : null}

              {canWrite ? (
                <Button type="submit" size="sm">
                  Apply selection
                </Button>
              ) : null}
            </ActionForm>
          </>
        )}
      </CardContent>
    </Card>
  );
}
