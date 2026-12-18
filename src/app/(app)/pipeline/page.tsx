import type { Metadata } from "next";
import { SquareKanban, UserCheck } from "lucide-react";

import { ModulePlaceholder } from "@/components/common/module-placeholder";
import { PageHeader } from "@/components/common/page-header";
import { CardHeading } from "@/components/common/card-heading";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { pipelineModule } from "@/features/crm/module";
import { PIPELINE_STAGES, RECRUITER_DECISION_STAGES } from "@/lib/validation";

export const metadata: Metadata = { title: pipelineModule.title };

export default function PipelinePage() {
  return (
    <>
      <PageHeader title={pipelineModule.title} description={pipelineModule.summary} />
      <ModulePlaceholder module={pipelineModule} icon={SquareKanban} />
      <Card>
        <CardHeader>
          <CardHeading>Recruitment stages</CardHeading>
          <CardDescription>
            Each candidate has a stage per vacancy. Stages marked with{" "}
            <UserCheck aria-label="recruiter decision" className="inline size-3.5 text-abn-navy" /> can only be set
            by a recruiter, never by AI or automation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {PIPELINE_STAGES.map((stage, index) => (
              <li key={stage.id} className="rounded-md border bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-heading text-sm font-semibold text-abn-navy">
                    {index + 1}. {stage.label}
                  </span>
                  {RECRUITER_DECISION_STAGES.has(stage.id) ? (
                    <UserCheck aria-label="Recruiter decision" className="size-4 shrink-0 text-abn-navy" />
                  ) : null}
                </div>
                <p className="mt-1 text-xs font-light text-muted-foreground">{stage.description}</p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </>
  );
}
