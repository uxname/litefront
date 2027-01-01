import type { ProfileOrder, ProfileRole } from "@generated/graphql";

export const ROLES = ["ADMIN", "USER"] as const satisfies ProfileRole[];

/** "newest" is the default and stays out of the address. */
export const SORTS = {
  newest: undefined,
  oldest: { field: "CREATED_AT", direction: "ASC" },
  name: { field: "DISPLAY_NAME", direction: "ASC" },
  "name-desc": { field: "DISPLAY_NAME", direction: "DESC" },
} as const satisfies Record<string, ProfileOrder | undefined>;

export type Sort = keyof typeof SORTS;

/** What the address holds. A default is left out. */
export interface PeopleSearch {
  page?: number;
  q?: string;
  role?: ProfileRole;
  sort?: Exclude<Sort, "newest">;
}

/** The server's limit on a search; a page number it can still turn into an offset. */
export const SEARCH_MAX = 100;
const PAGE_MAX = 1_000_000;

/**
 * The address is typed by anyone: whatever makes no sense is `undefined`. Every
 * key is returned, never left out: the router lays this result over the raw
 * address, so a left-out key keeps what was typed. The router reads `?q=42` as
 * a number.
 */
export const parsePeopleSearch = (
  search: Record<string, unknown>,
): PeopleSearch => {
  const page = Number(search.page);
  const q =
    typeof search.q === "string" || typeof search.q === "number"
      ? String(search.q).replaceAll("\0", "").slice(0, SEARCH_MAX)
      : "";
  const sort = Object.keys(SORTS).find((s) => s === search.sort) as Sort;
  return {
    page:
      Number.isInteger(page) && page > 1 ? Math.min(page, PAGE_MAX) : undefined,
    q: q || undefined,
    role: ROLES.find((r) => r === search.role),
    sort: sort === "newest" ? undefined : sort,
  } satisfies { [K in keyof Required<PeopleSearch>]: PeopleSearch[K] };
};

export const queryVariables = ({ page = 1, q, role, sort }: PeopleSearch) => ({
  page,
  filter: q || role ? { search: q, role } : undefined,
  orderBy: SORTS[sort ?? "newest"],
});
