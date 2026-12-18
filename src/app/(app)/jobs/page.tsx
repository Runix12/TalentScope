import type { Metadata } from "next";
import { BriefcaseBusiness } from "lucide-react";

import { ModulePlaceholder } from "@/components/common/module-placeholder";
import { PageHeader } from "@/components/common/page-header";
import { jobsModule } from "@/features/jobs/module";

export const metadata: Metadata = { title: jobsModule.title };

export default function Page() {
  return (
    <>
      <PageHeader title={jobsModule.title} description={jobsModule.summary} />
      <ModulePlaceholder module={jobsModule} icon={BriefcaseBusiness} />
    </>
  );
}
