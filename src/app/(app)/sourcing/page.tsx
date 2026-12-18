import type { Metadata } from "next";
import { Radar } from "lucide-react";

import { ModulePlaceholder } from "@/components/common/module-placeholder";
import { PageHeader } from "@/components/common/page-header";
import { sourcingModule } from "@/features/sourcing/module";

export const metadata: Metadata = { title: sourcingModule.title };

export default function Page() {
  return (
    <>
      <PageHeader title={sourcingModule.title} description={sourcingModule.summary} />
      <ModulePlaceholder module={sourcingModule} icon={Radar} />
    </>
  );
}
