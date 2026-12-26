import { m } from "@generated/paraglide/messages";
import { Alert, AlertTitle } from "@shared/ui/alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@shared/ui/alert-dialog";
import { Button } from "@shared/ui/button";
import { Spinner } from "@shared/ui/spinner";
import { AlertCircle, Trash2 } from "lucide-react";
import type { FC, RefObject } from "react";
import { useRemoveAvatar } from "../lib/useRemoveAvatar";

interface RemoveAvatarProps {
  /** Is there an uploaded avatar to remove? */
  hasAvatar: boolean;
  disabled: boolean;
  onRemoved: () => void;
  /** Takes the focus after a removal: the button that had it is gone. */
  focusAfter: RefObject<HTMLButtonElement | null>;
}

// Stays mounted without an avatar: the dialog must outlive its own button.
export const RemoveAvatar: FC<RemoveAvatarProps> = ({
  hasAvatar,
  disabled,
  onRemoved,
  focusAfter,
}) => {
  const { open, onOpenChange, confirm, pending, error, removed } =
    useRemoveAvatar(onRemoved);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {hasAvatar && (
        <AlertDialogTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="h-auto min-h-8 max-w-full py-1 whitespace-normal"
            aria-disabled={disabled}
            onClick={(event) => {
              if (disabled) event.preventDefault();
            }}
          >
            <Trash2 />
            {m.profile_avatar_remove()}
          </Button>
        </AlertDialogTrigger>
      )}
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          if (!removed.current) return;
          event.preventDefault();
          focusAfter.current?.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{m.profile_avatar_remove_title()}</AlertDialogTitle>
          <AlertDialogDescription>
            {m.profile_avatar_remove_desc()}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertTitle>{error}</AlertTitle>
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel aria-disabled={pending}>
            {m.common_cancel()}
          </AlertDialogCancel>
          <Button
            variant="destructive"
            aria-disabled={pending}
            onClick={() => void confirm()}
          >
            {pending && <Spinner />}
            {m.profile_avatar_remove_confirm()}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
