import { m } from "@generated/paraglide/messages";
import { Button } from "@shared/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { FC, ReactElement, ReactNode } from "react";

/** First, last and the neighbours of the current page; "gap" for what is left out. */
const pageWindow = (page: number, pageCount: number) => {
  const out: (number | "gap-before" | "gap-after")[] = [];
  let previous = 0;
  const shown = [1, page - 1, page, page + 1, pageCount];
  for (const n of [...new Set(shown)].sort((a, b) => a - b)) {
    if (n < 1 || n > pageCount) continue;
    // A gap of one page is that page: "…" would take the same room.
    if (n - previous === 2) out.push(n - 1);
    else if (n - previous > 2) out.push(n < page ? "gap-before" : "gap-after");
    out.push(n);
    previous = n;
  }
  return out;
};

interface PaginationProps {
  page: number;
  pageCount: number;
  /** The link to a page, e.g. a router `<Link>` with the page in the address. */
  link: (page: number, children: ReactNode) => ReactElement;
}

const SIZE = "h-9 min-w-9 px-2 pointer-coarse:h-11";

/** Numbered pages: previous, a window of numbers, next. */
export const Pagination: FC<PaginationProps> = ({ page, pageCount, link }) => {
  const step = (to: number, label: string, icon: ReactNode) =>
    to >= 1 && to <= pageCount ? (
      <Button variant="ghost" className={SIZE} aria-label={label} asChild>
        {link(to, icon)}
      </Button>
    ) : (
      <Button variant="ghost" className={SIZE} aria-label={label} disabled>
        {icon}
      </Button>
    );

  return (
    <nav aria-label={m.pagination_label()}>
      <ul className="flex flex-wrap items-center justify-center gap-1">
        <li>{step(page - 1, m.pagination_previous(), <ChevronLeft />)}</li>
        {pageWindow(page, pageCount).map((n) =>
          typeof n === "number" ? (
            <li key={n}>
              <Button
                variant={n === page ? "default" : "ghost"}
                className={SIZE}
                aria-label={m.pagination_page({ page: n })}
                aria-current={n === page ? "page" : undefined}
                asChild
              >
                {link(n, n)}
              </Button>
            </li>
          ) : (
            <li key={n} aria-hidden="true" className="px-1">
              …
            </li>
          ),
        )}
        <li>{step(page + 1, m.pagination_next(), <ChevronRight />)}</li>
      </ul>
    </nav>
  );
};
