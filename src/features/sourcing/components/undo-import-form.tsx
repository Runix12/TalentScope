import { CardHeading } from "@/components/common/card-heading";
import { ActionForm } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { undoImport } from "@/features/sourcing/actions";

/** Admins: remove the profiles an import created (source-level deletion request). */
export function UndoImportForm({ runId }: { runId: string }) {
  return (
    <Card>
      <CardHeader>
        <CardHeading>Undo this import</CardHeading>
        <CardDescription>
          For a deletion request from the source, or a file imported by mistake. Removes the new
          profiles this import created, with their matches. Profiles a recruiter has worked with
          since (another source, an activity, a task or a pipeline step beyond To review) are kept
          and counted. The run log stays as evidence; the action is recorded in the audit log.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ActionForm
          action={undoImport}
          label="Undo import"
          className="flex flex-wrap items-end gap-3 space-y-0"
        >
          <input type="hidden" name="runId" value={runId} />
          <div className="space-y-1.5">
            <Label htmlFor="undo-confirm">Type undo to confirm</Label>
            <Input id="undo-confirm" name="confirm" autoComplete="off" required className="w-40" />
          </div>
          <Button type="submit" variant="destructive">
            Remove imported profiles
          </Button>
        </ActionForm>
      </CardContent>
    </Card>
  );
}
