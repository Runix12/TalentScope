import type { Metadata } from "next";
import { ChartColumn } from "lucide-react";

import { ModulePlaceholder } from "@/components/common/module-placeholder";
import { PageHeader } from "@/components/common/page-header";
import { analyticsModule } from "@/features/analytics/module";

export const metadata: Metadata = { title: analyticsModule.title };

export default function Page() {
  return (
    <>
      <PageHeader title={analyticsModule.title} description={analyticsModule.summary} />
      <ModulePlaceholder module={analyticsModule} icon={ChartColumn} />
    </>
  );
}
