import { m } from "@generated/paraglide/messages";
import { Button } from "@shared/ui/button";
import { Spinner } from "@shared/ui/spinner";
import type { FC } from "react";

/** The button under a cursor list. It keeps the focus while the next page loads. */
export const LoadMore: FC<{ pending: boolean; onMore: () => void }> = ({
  pending,
  onMore,
}) => (
  <Button
    variant="outline"
    className="w-full sm:w-auto"
    aria-disabled={pending}
    onClick={() => {
      if (!pending) onMore();
    }}
  >
    {pending && <Spinner />}
    {m.list_load_more()}
  </Button>
);
