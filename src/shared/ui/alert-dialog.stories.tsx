import type { Meta, StoryFn } from "@storybook/react-vite";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "./alert-dialog";
import { Button } from "./button";

export default { component: AlertDialog } satisfies Meta<typeof AlertDialog>;

const Example = ({ open }: { open?: boolean }) => (
  <AlertDialog defaultOpen={open}>
    <AlertDialogTrigger asChild>
      <Button variant="outline">Remove photo</Button>
    </AlertDialogTrigger>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Remove photo?</AlertDialogTitle>
        <AlertDialogDescription>
          The uploaded image is deleted.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <Button variant="destructive">Remove</Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

export const Closed: StoryFn = () => <Example />;

export const Open: StoryFn = () => <Example open />;
