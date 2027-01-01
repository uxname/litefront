import type { Page } from "@playwright/test";

/**
 * The server behind the People screen, played in the browser: it keeps what the
 * mutations change, so a spec sees what the next request would answer.
 */

const PAGE_SIZE = 20;
const ME = "1";
const ROLES = ["ADMIN", "USER"];

const person = (
  id: number,
  displayName: string | null,
  extra: { roles?: string[]; blockedAt?: string } = {},
) => ({
  __typename: "AdminProfile",
  id: String(id),
  createdAt: new Date(Date.UTC(2024, 0, id)).toISOString(),
  oidcSub: `auth|${String(id).padStart(6, "0")}`,
  displayName,
  roles: extra.roles ?? ["USER"],
  blockedAt: extra.blockedAt ?? null,
});

const NAMES = [
  "Grace Hopper",
  "Alan Turing",
  "Barbara Liskov",
  "Edsger Dijkstra",
];

const directory = () => [
  person(1, "Ada Lovelace", { roles: ["ADMIN", "USER"] }),
  ...NAMES.map((n, i) => person(i + 2, n)),
  person(6, null, { blockedAt: "2024-06-01T00:00:00.000Z" }),
  person(
    7,
    "A very long display name that has to be cut off on a narrow screen",
    {
      roles: ["ADMIN", "USER"],
    },
  ),
  ...Array.from({ length: 38 }, (_, i) => person(i + 8, `Member ${i + 8}`)),
];

interface Filter {
  search?: string;
  role?: string;
}

export const stubPeople = async (
  page: Page,
  permissions = ["PROFILES_VIEW", "PROFILES_MANAGE"],
) => {
  const people = directory();
  /** Names of the operations the page sent. */
  const asked: string[] = [];

  const matching = ({ search, role }: Filter = {}) =>
    people.filter(
      (p) =>
        (!role || p.roles.includes(role)) &&
        `${p.displayName} ${p.oidcSub}`
          .toLowerCase()
          .includes((search ?? "").toLowerCase()),
    );

  // Newest first, as the server orders by default.
  const ordered = (
    found: typeof people,
    order?: { field: string; direction: string },
  ) => {
    const byName = order?.field === "DISPLAY_NAME";
    const sorted = [...found].sort((a, b) =>
      byName
        ? (a.displayName ?? "").localeCompare(b.displayName ?? "")
        : Number(a.id) - Number(b.id),
    );
    return order?.direction === "ASC" ? sorted : sorted.reverse();
  };

  /** The code the real server refuses these variables with, if it does. */
  const refusal = (name: string, v: Record<string, never>) => {
    const { search = "", role, ...rest } = (v.filter ?? {}) as Filter;
    const order = v.orderBy as Record<string, string> | undefined;
    const ok =
      (v.page === undefined ||
        (Number.isInteger(v.page) && v.page >= 1 && v.page <= 1e8)) &&
      Object.keys(rest).length === 0 &&
      search.length <= 100 &&
      !search.includes("\0") &&
      (role === undefined || ROLES.includes(role)) &&
      (!order ||
        (["CREATED_AT", "DISPLAY_NAME"].includes(order.field) &&
          ["ASC", "DESC"].includes(order.direction))) &&
      (v.after === undefined ||
        v.after === null ||
        people.some((p) => p.id === v.after)) &&
      (v.first === undefined || (v.first >= 1 && v.first <= 100));
    if (!ok) return "BAD_USER_INPUT";
    if (v.id === undefined) return;
    const roles = v.roles as string[] | undefined;
    if (roles && (!roles.length || !roles.every((r) => ROLES.includes(r)))) {
      return "BAD_USER_INPUT";
    }
    if (!people.some((p) => p.id === v.id)) return "NOT_FOUND";
    if (name === "BlockProfile" && v.id === ME) return "SELF_BLOCK";
  };

  const data = (name: string, v: Record<string, never>) => {
    if (name === "Me") {
      return {
        me: {
          __typename: "Profile",
          id: ME,
          roles: permissions.length ? ["ADMIN", "USER"] : ["USER"],
          permissions,
          avatarUrl: null,
          displayName: "Ada Lovelace",
          bio: null,
          createdAt: "2024-01-01T00:00:00.000Z",
          updatedAt: "2024-01-01T00:00:00.000Z",
        },
      };
    }
    if (name === "PeoplePage") {
      const found = ordered(matching(v.filter), v.orderBy);
      const number = v.page ?? 1;
      return {
        profilePage: {
          __typename: "AdminProfilePage",
          items: found.slice((number - 1) * PAGE_SIZE, number * PAGE_SIZE),
          total: found.length,
          page: number,
          pageSize: PAGE_SIZE,
        },
      };
    }
    if (name === "PeopleFeed") {
      const all = ordered(people);
      const from = v.after ? all.findIndex((p) => p.id === v.after) + 1 : 0;
      const slice = all.slice(from, from + PAGE_SIZE);
      return {
        profiles: {
          __typename: "AdminProfileConnection",
          edges: slice.map((p) => ({
            __typename: "AdminProfileEdge",
            cursor: p.id,
            node: p,
          })),
          pageInfo: {
            __typename: "PageInfo",
            hasNextPage: from + PAGE_SIZE < all.length,
            endCursor: slice.at(-1)?.id ?? null,
          },
        },
      };
    }
    const target = people.find((p) => p.id === v.id) as (typeof people)[number];
    if (name === "SetProfileRoles") {
      target.roles = v.roles;
      return { setProfileRoles: target };
    }
    target.blockedAt =
      name === "BlockProfile" ? "2024-07-01T00:00:00.000Z" : null;
    return name === "BlockProfile"
      ? { blockProfile: target }
      : { unblockProfile: target };
  };

  // `**/graphql**` also matches urql's GET queries.
  await page.route("**/graphql**", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const body = request.postData()
      ? request.postDataJSON()
      : {
          operationName: url.searchParams.get("operationName"),
          variables: JSON.parse(url.searchParams.get("variables") ?? "{}"),
        };
    asked.push(body.operationName);
    const variables = body.variables ?? {};
    const code = refusal(body.operationName, variables);
    return route.fulfill({
      json: code
        ? {
            data: null,
            errors: [{ message: "refused", extensions: { code } }],
          }
        : { data: data(body.operationName, variables) },
    });
  });
  await page.addInitScript(() =>
    localStorage.setItem("isTestAuthenticated", "true"),
  );
  return asked;
};
