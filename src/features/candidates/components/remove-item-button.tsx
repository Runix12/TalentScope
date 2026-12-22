import { ActionForm } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { removeCandidateItem } from "@/features/candidates/actions";

export function RemoveItemButton({
  id,
  candidateId,
  kind,
  label,
}: {
  id: string;
  candidateId: string;
  kind: "candidate_experience" | "candidate_education" | "candidate_skills";
  label: string;
}) {
  return (
    <ActionForm action={removeCandidateItem} label={`Remove ${label}`}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="candidateId" value={candidateId} />
      <input type="hidden" name="kind" value={kind} />
      <Button type="submit" size="sm" variant="ghost" aria-label={`Remove ${label}`}>
        Remove
      </Button>
    </ActionForm>
  );
}
