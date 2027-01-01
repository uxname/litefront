import {
  type AdminProfileFieldsFragment,
  BlockProfileDocument,
  type ProfileRole,
  SetProfileRolesDocument,
  UnblockProfileDocument,
} from "@generated/graphql";
import { m } from "@generated/paraglide/messages";
import { toast } from "@shared/ui/sonner";
import { useState } from "react";
import { type CombinedError, useMutation } from "urql";
import { changeErrorMessage, errorCode, isRefusal } from "./errors";

export type Person = AdminProfileFieldsFragment;

export const personName = (person: Person): string =>
  person.displayName || m.people_no_name();

/** A change that is asked about first. */
export interface Question {
  kind: "block" | "leave-admin";
  person: Person;
}

/**
 * Role, block and unblock. One at a time; a failure is kept to be shown.
 * `onRefused` re-reads what the caller may do, `onStale` the list.
 */
export const useAccessActions = (
  onRefused: () => void,
  onStale: () => void,
) => {
  const [, setRoles] = useMutation(SetProfileRolesDocument);
  const [, block] = useMutation(BlockProfileDocument);
  const [, unblock] = useMutation(UnblockProfileDocument);
  const [pendingId, setPendingId] = useState<string>();
  const [error, setError] = useState<string>();
  const [question, setQuestion] = useState<Question>();

  const run = async (
    person: Person,
    change: () => Promise<{ error?: CombinedError }>,
    done: (name: { name: string }) => string,
  ) => {
    if (pendingId) return;
    setPendingId(person.id);
    setError(undefined);
    const result = await change();
    setPendingId(undefined);
    if (result.error) {
      setError(changeErrorMessage(result.error));
      const code = errorCode(result.error);
      const unknown = !isRefusal(result.error);
      // One's own role may be gone, which only reading `me` again tells.
      if (
        code === "FORBIDDEN" ||
        (unknown && question?.kind === "leave-admin")
      ) {
        onRefused();
      }
      if (code === "NOT_FOUND" || unknown) onStale();
      // The truth is in the row, not behind a dialog that offers to repeat.
      if (unknown) setQuestion(undefined);
      return;
    }
    setQuestion(undefined);
    toast.success(done({ name: personName(person) }));
  };

  const changeRoles = (person: Person, roles: ProfileRole[]) =>
    run(
      person,
      () => setRoles({ id: person.id, roles }),
      m.people_roles_changed,
    );

  return {
    pendingId,
    error,
    question,
    ask: (next: Question) => {
      setError(undefined);
      setQuestion(next);
    },
    cancel: () => {
      // The request cannot be taken back: the dialog stays until it answers.
      if (pendingId) return;
      setError(undefined);
      setQuestion(undefined);
    },
    confirm: () => {
      if (!question) return;
      const { kind, person } = question;
      return kind === "block"
        ? run(person, () => block({ id: person.id }), m.people_blocked_done)
        : changeRoles(
            person,
            person.roles.filter((role) => role !== "ADMIN"),
          );
    },
    changeRoles,
    unblock: (person: Person) =>
      run(person, () => unblock({ id: person.id }), m.people_unblocked_done),
  };
};
