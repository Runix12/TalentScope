import { CardHeading } from "@/components/common/card-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { changeMemberRole, inviteMember, revokeInvitation, setMemberActive } from "@/features/settings/actions";
import { ActionForm, selectClassName } from "@/features/settings/components/action-form";
import { listMembers, listOpenInvitations } from "@/features/settings/members.server";
import { getAuthContext } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/format";
import { ROLES, ROLE_LABELS, hasPermission } from "@/lib/permissions";

function RoleOptions() {
  return ROLES.map((role) => (
    <option key={role} value={role}>
      {ROLE_LABELS[role]}
    </option>
  ));
}

export async function TeamSection() {
  const auth = await getAuthContext();

  if (auth.status !== "member") {
    return (
      <Card>
        <CardHeader>
          <CardHeading>Team</CardHeading>
          <CardDescription>
            Users and invitations are managed here once a Supabase project is connected (demo mode now).
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const me = auth.profile;
  const isAdmin = hasPermission(me.role, "users:manage");
  const [members, invitations] = await Promise.all([listMembers(), isAdmin ? listOpenInvitations() : []]);

  return (
    <>
      <Card>
        <CardHeader>
          <CardHeading>Team</CardHeading>
          <CardDescription>
            Members of {me.organizationName}.{" "}
            {isAdmin
              ? "Role changes and deactivations take effect immediately and are recorded in the audit log."
              : "Only admins can change roles or invite people."}
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-6">Member</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                {isAdmin ? <TableHead className="pr-6 text-right">Access</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((member) => {
                const self = member.id === me.id;
                return (
                  <TableRow key={member.id}>
                    <TableCell className="pl-6">
                      <span className="block font-normal">
                        {member.fullName ?? member.email}
                        {self ? <span className="text-muted-foreground"> (you)</span> : null}
                      </span>
                      <span className="block text-xs font-light text-muted-foreground">{member.email}</span>
                    </TableCell>
                    <TableCell>
                      {isAdmin && !self ? (
                        <ActionForm action={changeMemberRole} label={`Role of ${member.email}`} className="flex flex-wrap items-center gap-2 space-y-0">
                          <input type="hidden" name="profileId" value={member.id} />
                          <label htmlFor={`role-${member.id}`} className="sr-only">
                            Role of {member.email}
                          </label>
                          <select key={member.role} id={`role-${member.id}`} name="role" defaultValue={member.role} className={selectClassName}>
                            <RoleOptions />
                          </select>
                          <Button type="submit" size="sm" variant="outline">
                            Save
                          </Button>
                        </ActionForm>
                      ) : (
                        ROLE_LABELS[member.role]
                      )}
                    </TableCell>
                    <TableCell>
                      {member.isActive ? <Badge variant="secondary">Active</Badge> : <Badge variant="outline">Deactivated</Badge>}
                    </TableCell>
                    {isAdmin ? (
                      <TableCell className="pr-6 text-right">
                        {self ? null : (
                          <ActionForm action={setMemberActive} label={`Access of ${member.email}`}>
                            <input type="hidden" name="profileId" value={member.id} />
                            <input type="hidden" name="active" value={member.isActive ? "false" : "true"} />
                            <Button type="submit" size="sm" variant={member.isActive ? "ghost" : "outline"}>
                              {member.isActive ? "Deactivate" : "Reactivate"}
                            </Button>
                          </ActionForm>
                        )}
                      </TableCell>
                    ) : null}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {isAdmin ? (
        <Card>
          <CardHeader>
            <CardHeading>Invitations</CardHeading>
            <CardDescription>
              Invite a colleague by e-mail. They get access the first time they sign in with that Microsoft account.
              Invitations expire after 14 days.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <ActionForm action={inviteMember} label="Invite a member" className="grid gap-3 space-y-0 sm:grid-cols-[1fr_auto_auto] sm:items-end">
              <div className="space-y-1.5">
                <Label htmlFor="invite-email">E-mail</Label>
                <Input id="invite-email" name="email" type="email" required autoComplete="off" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="invite-role">Role</Label>
                <select id="invite-role" name="role" defaultValue="recruiter" className={`${selectClassName} w-full sm:w-36`}>
                  <RoleOptions />
                </select>
              </div>
              <Button type="submit">Invite</Button>
            </ActionForm>

            {invitations.length === 0 ? (
              <p className="text-sm font-light text-muted-foreground">No open invitations.</p>
            ) : (
              <ul className="divide-y rounded-md border" aria-label="Open invitations">
                {invitations.map((invitation) => (
                  <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate">{invitation.email}</span>
                      <span className="block text-xs font-light text-muted-foreground">
                        {ROLE_LABELS[invitation.role]} · expires {formatDate(invitation.expiresAt)}
                      </span>
                    </span>
                    <ActionForm action={revokeInvitation} label={`Revoke invitation for ${invitation.email}`}>
                      <input type="hidden" name="invitationId" value={invitation.id} />
                      <Button type="submit" size="sm" variant="ghost">
                        Revoke
                      </Button>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}
    </>
  );
}
