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
} from "@shared/ui/alert-dialog";
import { Button } from "@shared/ui/button";
import { Spinner } from "@shared/ui/spinner";
import { AlertCircle } from "lucide-react";
import type { FC } from "react";
import { personName, type Question } from "../lib/useAccessActions";

interface AccessQuestionProps {
  question: Question | undefined;
  pending: boolean;
  error: string | undefined;
  onConfirm: () => void;
  onCancel: () => void;
  /** Puts the focus back: the menu item that opened the dialog is gone. */
  onClosed: (personId: string) => void;
}

export const AccessQuestion: FC<AccessQuestionProps> = ({
  question,
  pending,
  error,
  onConfirm,
  onCancel,
  onClosed,
}) => {
  const block = question?.kind === "block";
  const name = question ? personName(question.person) : "";
  return (
    <AlertDialog
      open={question !== undefined}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      {question && (
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onClosed(question.person.id);
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {block
                ? m.people_block_title({ name })
                : m.people_leave_admin_title()}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {block ? m.people_block_desc() : m.people_leave_admin_desc()}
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
              onClick={onConfirm}
            >
              {pending && <Spinner />}
              {block ? m.people_block() : m.people_leave_admin()}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
};
