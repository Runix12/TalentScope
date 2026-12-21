import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Settings } from "lucide-react";

import { IntegrationStatusList } from "@/components/common/integration-status-list";
import { ModulePlaceholder } from "@/components/common/module-placeholder";
import { PageHeader } from "@/components/common/page-header";
import { CardHeading } from "@/components/common/card-heading";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AuditLogCard } from "@/features/audit/components/audit-log-card";
import { AutomationSettingsSection } from "@/features/automation/components/automation-settings-section";
import { RetentionSection } from "@/features/settings/components/retention-section";
import { TeamSection } from "@/features/settings/components/team-section";
import { settingsModule } from "@/features/settings/module";
import { getIntegrationStatuses } from "@/lib/integrations.server";
import { PERMISSIONS, ROLES, ROLE_LABELS, hasPermission } from "@/lib/permissions";

export const metadata: Metadata = { title: "Settings" };

/** Reads configuration at request time so status reflects the running environment. */
async function IntegrationStatuses() {
  await connection();
  return <IntegrationStatusList items={getIntegrationStatuses()} />;
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title={settingsModule.title} description={settingsModule.summary} />

      <Suspense fallback={<Skeleton className="h-48 w-full" />}>
        <TeamSection />
      </Suspense>

      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <RetentionSection />
      </Suspense>

      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <AutomationSettingsSection />
      </Suspense>

      <Suspense fallback={null}>
        <AuditLogCard />
      </Suspense>

      <Card>
        <CardHeader>
          <CardHeading>Integrations</CardHeading>
          <CardDescription>
            Configuration status only. &ldquo;Configured&rdquo; means credentials are present; it does not mean a
            connection was tested.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-40 w-full" />}>
            <IntegrationStatuses />
          </Suspense>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardHeading>Roles and permissions</CardHeading>
          <CardDescription>
            Enforced on the server and in the database with row-level security.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-6">Permission</TableHead>
                {ROLES.map((role) => (
                  <TableHead key={role} className="text-center last:pr-6">
                    {ROLE_LABELS[role]}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {PERMISSIONS.map((permission) => (
                <TableRow key={permission}>
                  <TableCell className="pl-6 font-mono text-xs">{permission}</TableCell>
                  {ROLES.map((role) => (
                    <TableCell key={role} className="text-center last:pr-6">
                      {hasPermission(role, permission) ? (
                        <span className="text-abn-teal-text" aria-label="Allowed">●</span>
                      ) : (
                        <span className="text-abn-gray" aria-label="Not allowed">–</span>
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ModulePlaceholder module={settingsModule} icon={Settings} />
    </>
  );
}
