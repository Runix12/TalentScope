import Link from "next/link";
import { ScrollText } from "lucide-react";

import { CardHeading } from "@/components/common/card-heading";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { getAuthContext } from "@/lib/auth/session.server";
import { hasPermission } from "@/lib/permissions";

/** Settings card linking to the audit log (admins only). */
export async function AuditLogCard() {
  const auth = await getAuthContext();
  if (auth.status !== "member" || !hasPermission(auth.profile.role, "audit:read")) return null;
  return (
    <Card>
      <CardHeader>
        <CardHeading>Audit log</CardHeading>
        <CardDescription>
          Every change to vacancies, candidates, matches, privacy records, users and settings, plus
          data exports and undone imports. Values are never stored, only which fields changed.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild variant="outline">
          <Link href="/settings/audit">
            <ScrollText aria-hidden="true" />
            Open audit log
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
