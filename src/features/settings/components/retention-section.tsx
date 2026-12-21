import { CardHeading } from "@/components/common/card-heading";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateRetention } from "@/features/settings/actions";
import { ActionForm } from "@/features/settings/components/action-form";
import { getRetentionSummary } from "@/features/settings/members.server";
import { getAuthContext } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";

export async function RetentionSection() {
  const auth = await getAuthContext();
  if (auth.status !== "member") return null;

  const summary = await getRetentionSummary(auth.profile.organizationId);
  if (!summary) return null;
  const canManage = hasPermission(auth.profile.role, "retention:manage");

  return (
    <Card>
      <CardHeader>
        <CardHeading>Data retention</CardHeading>
        <CardDescription>
          Candidate data is kept for <strong className="font-semibold">{summary.months} months</strong> after the
          last contact: a call, e-mail, message or meeting, a pipeline step, or the profile being collected again.
          Internal notes do not count. Nothing is deleted automatically; candidates past their date are listed for
          review.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-light text-muted-foreground">Candidate profiles</dt>
            <dd className="font-heading text-2xl font-semibold text-abn-navy">{summary.candidates}</dd>
          </div>
          <div>
            <dt className="text-xs font-light text-muted-foreground">Past retention date</dt>
            <dd
              className={`font-heading text-2xl font-semibold ${summary.expired > 0 ? "text-destructive" : "text-abn-navy"}`}
            >
              {summary.expired}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-light text-muted-foreground">Next retention date</dt>
            <dd className="font-heading text-2xl font-semibold text-abn-navy">
              {summary.nextExpiry ? formatDate(summary.nextExpiry) : "—"}
            </dd>
          </div>
        </dl>

        {canManage ? (
          <ActionForm action={updateRetention} label="Retention period" className="flex flex-wrap items-end gap-3 space-y-0">
            <div className="space-y-1.5">
              <Label htmlFor="retention-months">Retention period (months)</Label>
              <Input
                key={summary.months}
                id="retention-months"
                name="months"
                type="number"
                min={1}
                max={60}
                step={1}
                defaultValue={summary.months}
                required
                className="w-32"
              />
            </div>
            <Button type="submit" variant="outline">
              Save period
            </Button>
          </ActionForm>
        ) : null}
      </CardContent>
    </Card>
  );
}
