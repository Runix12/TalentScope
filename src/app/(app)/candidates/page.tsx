import type { Metadata } from "next";
import { Users } from "lucide-react";

import { ModulePlaceholder } from "@/components/common/module-placeholder";
import { PageHeader } from "@/components/common/page-header";
import { candidatesModule } from "@/features/candidates/module";

export const metadata: Metadata = { title: candidatesModule.title };

export default function Page() {
  return (
    <>
      <PageHeader title={candidatesModule.title} description={candidatesModule.summary} />
      <ModulePlaceholder module={candidatesModule} icon={Users} />
    </>
  );
}
