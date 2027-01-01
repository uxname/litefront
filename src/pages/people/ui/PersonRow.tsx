import { roleLabel } from "@features/profile";
import type { ProfileRole } from "@generated/graphql";
import { m } from "@generated/paraglide/messages";
import { getLocale } from "@generated/paraglide/runtime";
import { Badge } from "@shared/ui/badge";
import { Button } from "@shared/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@shared/ui/dropdown-menu";
import { Spinner } from "@shared/ui/spinner";
import { Ban, CircleCheck, Ellipsis } from "lucide-react";
import type { FC } from "react";
import { ROLES } from "../lib/search";
import { type Person, personName } from "../lib/useAccessActions";

interface PersonRowProps {
  person: Person;
  self: boolean;
  canManage: boolean;
  pending: boolean;
  /** A change is on its way, here or on another row: one at a time. */
  busy: boolean;
  onRoles: (roles: ProfileRole[]) => void;
  onBlock: () => void;
  onUnblock: () => void;
}

export const PersonRow: FC<PersonRowProps> = ({
  person,
  self,
  canManage,
  pending,
  busy,
  onRoles,
  onBlock,
  onUnblock,
}) => (
  <li className="flex items-start gap-3 px-6 py-4">
    <div className="min-w-0 flex-1 space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="min-w-0 truncate text-sm font-semibold">
          {personName(person)}
        </h2>
        {self && <Badge variant="outline">{m.people_you()}</Badge>}
        {person.roles.map((role) => (
          <Badge key={role} variant="secondary">
            {roleLabel(role)}
          </Badge>
        ))}
        {person.blockedAt && (
          <Badge variant="destructive">
            <Ban />
            {m.people_blocked()}
          </Badge>
        )}
      </div>
      <p className="truncate text-sm text-muted-foreground" translate="no">
        {person.oidcSub}
      </p>
      <p className="text-xs text-muted-foreground">
        {m.profile_member_since({
          date: new Intl.DateTimeFormat(getLocale(), {
            dateStyle: "medium",
            timeZone: "UTC",
          }).format(new Date(person.createdAt)),
        })}
      </p>
    </div>
    {canManage && (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="pointer-coarse:size-11"
            data-person={person.id}
            aria-label={m.people_actions({ name: personName(person) })}
            aria-busy={pending}
          >
            {pending ? <Spinner /> : <Ellipsis />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuLabel>{m.people_roles()}</DropdownMenuLabel>
          {ROLES.map((role) => {
            const held = person.roles.includes(role);
            return (
              <DropdownMenuCheckboxItem
                key={role}
                checked={held}
                // A person holds at least one role.
                disabled={busy || (held && person.roles.length === 1)}
                onCheckedChange={() =>
                  onRoles(
                    held
                      ? person.roles.filter((r) => r !== role)
                      : [...person.roles, role],
                  )
                }
              >
                {roleLabel(role)}
              </DropdownMenuCheckboxItem>
            );
          })}
          <DropdownMenuSeparator />
          {person.blockedAt ? (
            <DropdownMenuItem disabled={busy} onSelect={onUnblock}>
              <CircleCheck />
              {m.people_unblock()}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              variant="destructive"
              disabled={busy || self}
              onSelect={onBlock}
            >
              <Ban />
              {m.people_block()}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    )}
  </li>
);
