import { CardHeading } from "@/components/common/card-heading";
import { ActionForm } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateAutomationSettings } from "@/features/automation/actions";
import { getAutomationSettings } from "@/features/automation/queries.server";
import { getAuthContext } from "@/lib/auth/session.server";
import { hasPermission } from "@/lib/permissions";

/** Settings → Automation: pause switch and limits of the weekly run. */
export async function AutomationSettingsSection() {
  const auth = await getAuthContext();
  if (auth.status !== "member") return null;
  const settings = await getAutomationSettings();
  if (!settings) return null;
  const canManage = hasPermission(auth.profile.role, "integrations:manage");

  return (
    <Card>
      <CardHeader>
        <CardHeading>Weekly automation</CardHeading>
        <CardDescription>
          n8n calls TalentScope every Monday at 07:00 (Brussels time). The run assesses waiting
          matches with AI and writes a summary with counts only. It never rejects, shortlists or
          contacts anyone. New organizations start paused.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {canManage ? (
          <ActionForm
            action={updateAutomationSettings}
            label="Automation settings"
            className="space-y-4"
          >
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                key={`weekly-${settings.weeklyEnabled}`}
                name="weeklyEnabled"
                defaultChecked={settings.weeklyEnabled}
                className="mt-0.5 size-4 accent-[var(--abn-navy)]"
              />
              <span>
                Run every week
                <span className="block text-xs font-light text-muted-foreground">
                  Untick to pause. Manual runs from Sourcing stay available.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                key={`ai-${settings.aiMatchingEnabled}`}
                name="aiMatchingEnabled"
                defaultChecked={settings.aiMatchingEnabled}
                className="mt-0.5 size-4 accent-[var(--abn-navy)]"
              />
              <span>
                AI match assessments
                <span className="block text-xs font-light text-muted-foreground">
                  For matches in Discovered or To review on open vacancies with approved
                  requirements, when no up-to-date assessment exists.
                </span>
              </span>
            </label>
            <div className="space-y-1.5">
              <Label htmlFor="max-assessments">Maximum AI assessments per run</Label>
              <Input
                key={`max-${settings.maxAssessmentsPerRun}`}
                id="max-assessments"
                name="maxAssessmentsPerRun"
                type="number"
                min={0}
                max={200}
                step={1}
                defaultValue={settings.maxAssessmentsPerRun}
                required
                className="w-32"
              />
              <p className="text-xs font-light text-muted-foreground">
                Caps the Claude API spend of one run. 0 to 200.
              </p>
            </div>
            <Button type="submit" variant="outline">
              Save automation settings
            </Button>
          </ActionForm>
        ) : (
          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-light text-muted-foreground">Weekly run</dt>
              <dd>{settings.weeklyEnabled ? "On" : "Paused"}</dd>
            </div>
            <div>
              <dt className="text-xs font-light text-muted-foreground">AI match assessments</dt>
              <dd>{settings.aiMatchingEnabled ? "On" : "Off"}</dd>
            </div>
            <div>
              <dt className="text-xs font-light text-muted-foreground">Maximum per run</dt>
              <dd>{settings.maxAssessmentsPerRun}</dd>
            </div>
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
