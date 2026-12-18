import type { Metadata } from "next";
import { GitCompareArrows } from "lucide-react";

import { ModulePlaceholder } from "@/components/common/module-placeholder";
import { PageHeader } from "@/components/common/page-header";
import { matchingModule } from "@/features/matching/module";

export const metadata: Metadata = { title: matchingModule.title };

export default function Page() {
  return (
    <>
      <PageHeader title={matchingModule.title} description={matchingModule.summary} />
      <ModulePlaceholder module={matchingModule} icon={GitCompareArrows} />
    </>
  );
}
