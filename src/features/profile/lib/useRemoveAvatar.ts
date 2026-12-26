import { RemoveAvatarDocument } from "@generated/graphql";
import { m } from "@generated/paraglide/messages";
import { toast } from "@shared/ui/sonner";
import { useRef, useState } from "react";
import { useMutation } from "urql";

/** State of the "Remove photo?" dialog and the mutation behind its button. */
export const useRemoveAvatar = (onRemoved: () => void) => {
  const [{ fetching }, removeAvatar] = useMutation(RemoveAvatarDocument);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  /** The dialog is closing because the photo went, and its button with it. */
  const removed = useRef(false);

  const onOpenChange = (next: boolean) => {
    // The request cannot be taken back: the dialog stays until it answers.
    if (fetching) return;
    removed.current = false;
    setError(undefined);
    setOpen(next);
  };

  const confirm = async () => {
    if (fetching) return;
    setError(undefined);
    const result = await removeAvatar({});
    if (result.error) {
      const expired = result.error.graphQLErrors.some(
        (e) => e.extensions?.code === "UNAUTHENTICATED",
      );
      setError(
        expired ? m.auth_session_expired() : m.profile_avatar_remove_error(),
      );
      return;
    }
    removed.current = true;
    onRemoved();
    setOpen(false);
    toast.success(m.profile_avatar_removed());
  };

  return { open, onOpenChange, confirm, pending: fetching, error, removed };
};
