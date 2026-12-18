import { CircleCheck, ShieldCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { DiamondWatermark } from "@/components/common/diamond-watermark";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { ModuleDefinition } from "@/types/module";

/**
 * Empty state for modules that are not built yet. Describes what the module
 * will do and when; it never shows fake functionality.
 */
export function ModulePlaceholder({ module, icon: Icon }: { module: ModuleDefinition; icon: LucideIcon }) {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="relative overflow-hidden bg-abn-gradient px-6 py-8 text-white sm:px-8">
        <DiamondWatermark className="-top-16 -right-10 w-72 text-white" />
        <div className="relative flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/30">
            <Icon aria-hidden="true" className="size-5" />
          </span>
          <div className="space-y-2">
            <Badge className="border-white/40 bg-white/15 font-normal text-white" variant="outline">
              {module.plannedPhaseLabel}
            </Badge>
            <h2 className="text-xl font-semibold text-white">{module.placeholderTitle ?? `${module.title} is not available yet`}</h2>
            <p className="max-w-2xl text-sm font-light text-white/90">{module.summary}</p>
          </div>
        </div>
      </div>
      <CardContent className="grid gap-8 px-6 py-6 sm:px-8 md:grid-cols-2">
        <section aria-labelledby={`${module.id}-capabilities`} className="space-y-3">
          <h3 id={`${module.id}-capabilities`} className="text-sm font-semibold">
            What this module will do
          </h3>
          <ul className="space-y-2">
            {module.capabilities.map((capability) => (
              <li key={capability} className="flex gap-2 text-sm font-light">
                <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-abn-teal-text" />
                <span>{capability}</span>
              </li>
            ))}
          </ul>
        </section>
        {module.guardrails?.length ? (
          <section aria-labelledby={`${module.id}-guardrails`} className="space-y-3">
            <h3 id={`${module.id}-guardrails`} className="text-sm font-semibold">
              Built-in safeguards
            </h3>
            <ul className="space-y-2">
              {module.guardrails.map((guardrail) => (
                <li key={guardrail} className="flex gap-2 text-sm font-light">
                  <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-abn-navy" />
                  <span>{guardrail}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </CardContent>
    </Card>
  );
}
