import { createGraphQLClient, GraphQLProvider } from "@shared/api";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import {
  cleanup,
  configure,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useAuth } from "react-oidc-context";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parsePeopleSearch } from "../lib/search";
import { PeoplePage } from ".";

vi.mock("@shared/ui/sonner", () => ({ toast: { success: vi.fn() } }));

const person = (id: number, extra: object = {}) => ({
  __typename: "AdminProfile",
  id: String(id),
  createdAt: "2024-05-01T10:00:00Z",
  oidcSub: `sub-${id}`,
  displayName: `Person ${id}`,
  roles: ["USER"],
  blockedAt: null as string | null,
  ...extra,
});

/** The server behind the screen: what it was asked and what it answers. */
const server = {
  permissions: ["PROFILES_VIEW", "PROFILES_MANAGE"],
  people: [] as ReturnType<typeof person>[],
  asked: [] as {
    name: string;
    variables: Record<string, never>;
    address: string;
  }[],
  /** The next change, or list read, is refused with this code. */
  refuseChange: "",
  refuseList: "",
  /** The change is applied, and its answer never arrives. */
  loseAnswer: false,
};

const answer = (name: string, variables: Record<string, never>) => {
  const refusal = (code: string) => ({
    data: null,
    errors: [{ message: "no", extensions: { code } }],
  });
  if (name === "Me") {
    return {
      data: {
        me: {
          __typename: "Profile",
          id: "1",
          roles: ["ADMIN"],
          permissions: server.permissions,
          avatarUrl: null,
          displayName: "Person 1",
          bio: null,
          createdAt: "2024-05-01T10:00:00Z",
          updatedAt: "2024-05-01T10:00:00Z",
        },
      },
    };
  }
  if (name === "PeoplePage") {
    if (server.refuseList) return refusal(server.refuseList);
    const { page, filter } = variables as unknown as {
      page: number;
      filter?: { role?: string; search?: string };
    };
    const found = server.people.filter(
      (p) =>
        (!filter?.role || p.roles.includes(filter.role)) &&
        p.displayName.includes(filter?.search ?? ""),
    );
    return {
      data: {
        profilePage: {
          __typename: "AdminProfilePage",
          items: found.slice((page - 1) * 2, page * 2),
          total: found.length,
          page,
          pageSize: 2,
        },
      },
    };
  }
  if (server.refuseChange) return refusal(server.refuseChange);
  const target = server.people.find((p) => p.id === variables.id);
  if (!target) return refusal("NOT_FOUND");
  if (name === "SetProfileRoles") target.roles = variables.roles;
  if (name === "BlockProfile") target.blockedAt = "2024-06-01T10:00:00Z";
  if (name === "UnblockProfile") target.blockedAt = null;
  const field = {
    SetProfileRoles: "setProfileRoles",
    BlockProfile: "blockProfile",
    UnblockProfile: "unblockProfile",
  }[name] as string;
  return { data: { [field]: { ...target } } };
};

const fakeFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input));
  const body = init?.body
    ? JSON.parse(String(init.body))
    : {
        operationName: url.searchParams.get("operationName"),
        variables: JSON.parse(url.searchParams.get("variables") ?? "{}"),
      };
  server.asked.push({
    name: body.operationName,
    variables: body.variables,
    address: url.search,
  });
  const reply = answer(body.operationName, body.variables ?? {});
  if (server.loseAnswer && !body.operationName.startsWith("People")) {
    if (body.operationName !== "Me") throw new TypeError("Failed to fetch");
  }
  return new Response(JSON.stringify(reply), {
    headers: { "content-type": "application/json" },
  });
};

const show = (address = "/people") => {
  const root = createRootRoute();
  const people = createRoute({
    getParentRoute: () => root,
    path: "/people",
    validateSearch: parsePeopleSearch,
    component: () => <PeoplePage search={people.useSearch()} />,
  });
  const router = createRouter({
    routeTree: root.addChildren([people]),
    history: createMemoryHistory({ initialEntries: [address] }),
  });
  render(
    <GraphQLProvider value={createGraphQLClient("token")}>
      <RouterProvider router={router as never} />
    </GraphQLProvider>,
  );
  return router;
};

const name = (n: number) =>
  screen.findByRole("heading", { level: 2, name: `Person ${n}` });
const gone = (n: number) =>
  expect(
    screen.queryByRole("heading", { level: 2, name: `Person ${n}` }),
  ).not.toBeInTheDocument();
const row = (n: number) =>
  screen
    .getByRole("heading", { level: 2, name: `Person ${n}` })
    .closest("li") as HTMLElement;
const openActions = async (n: number) => {
  await userEvent.click(
    within(row(n)).getByRole("button", { name: "people_actions" }),
  );
};
const item = (role: string, text: string) =>
  screen.getByRole(role, { name: text });

beforeEach(() => {
  vi.stubGlobal("fetch", fakeFetch);
  vi.mocked(useAuth).mockReturnValue({
    isAuthenticated: true,
    isLoading: false,
    user: { profile: {} },
    signinRedirect: vi.fn(),
    events: { addUserLoaded: vi.fn() },
  } as never);
  server.permissions = ["PROFILES_VIEW", "PROFILES_MANAGE"];
  server.people = [
    person(1, { roles: ["ADMIN", "USER"] }),
    person(2),
    person(3),
  ];
  server.asked = [];
  server.refuseChange = "";
  server.refuseList = "";
  server.loseAnswer = false;
});

// A whole screen with its router and cache: slow to draw on a loaded machine.
configure({ asyncUtilTimeout: 5000 });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("People page", () => {
  it("refuses a person without the permission and asks for no list", async () => {
    server.permissions = [];
    show();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "error_access_denied",
    );
    expect(server.asked.map((a) => a.name)).not.toContain("PeoplePage");
  });

  it("offers no actions to who may only look", async () => {
    server.permissions = ["PROFILES_VIEW"];
    show();
    await name(1);
    expect(
      screen.queryByRole("button", { name: "people_actions" }),
    ).not.toBeInTheDocument();
  });

  it("reads page, search, role and sort from the address", async () => {
    show("/people?page=2&role=USER&sort=name");
    await name(3);
    expect(
      server.asked.find((a) => a.name === "PeoplePage")?.variables,
    ).toEqual({
      page: 2,
      filter: { role: "USER" },
      orderBy: { field: "DISPLAY_NAME", direction: "ASC" },
    });
  });

  it("keeps the search out of the request's address", async () => {
    show("/people?q=Person");
    await name(1);
    expect(server.asked.find((a) => a.name === "PeoplePage")?.address).toBe("");
  });

  it("walks pages and starts over when the search changes", async () => {
    const router = show();
    await name(1);
    await userEvent.click(
      screen.getByRole("link", { name: "pagination_next" }),
    );
    await name(3);
    expect(router.state.location.search).toEqual({ page: 2 });

    await userEvent.type(
      screen.getByRole("searchbox", { name: "people_search" }),
      "Person 2",
    );
    await name(2);
    expect(router.state.location.search).toEqual({ q: "Person 2" });
    gone(3);

    // Back puts the address and the box back.
    router.history.back();
    await name(1);
    await waitFor(() => expect(screen.getByRole("searchbox")).toHaveValue(""));
  });

  it("filters by role and sorts from the menus", async () => {
    const router = show();
    await name(1);
    await userEvent.click(screen.getByRole("button", { name: /people_role:/ }));
    await userEvent.click(item("menuitemradio", "role_admin"));
    await waitFor(() => gone(2));
    await userEvent.click(screen.getByRole("button", { name: /people_sort:/ }));
    await userEvent.click(item("menuitemradio", "people_sort_oldest"));
    await waitFor(() =>
      expect(router.state.location.search).toEqual({
        role: "ADMIN",
        sort: "oldest",
      }),
    );
  });

  it.each([
    ["/people?page=9", "people_no_such_page", "people_last_page"],
    ["/people?q=nobody", "people_no_match", "people_clear_filters"],
  ])("says what is wrong with %s", async (address, text, link) => {
    show(address);
    expect(await screen.findByText(text)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: link }));
    await screen.findAllByRole("heading", { level: 2, name: /Person/ });
  });

  it("says that there is nobody", async () => {
    server.people = [];
    show();
    expect(await screen.findByText("people_empty")).toBeInTheDocument();
  });

  it("offers a retry when the list does not load", async () => {
    server.refuseList = "INTERNAL_SERVER_ERROR";
    show();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "people_load_error",
    );
    server.refuseList = "";
    await userEvent.click(screen.getByRole("button", { name: "action_retry" }));
    await name(1);
  });

  it("asks before blocking, and unblocks", async () => {
    show();
    await name(2);
    await openActions(2);
    await userEvent.click(item("menuitem", "people_block"));
    expect(server.people[1].blockedAt).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "people_block" }));
    await waitFor(() =>
      expect(within(row(2)).getByText("people_blocked")).toBeInTheDocument(),
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await openActions(2);
    await userEvent.click(item("menuitem", "people_unblock"));
    await waitFor(() =>
      expect(
        within(row(2)).queryByText("people_blocked"),
      ).not.toBeInTheDocument(),
    );
  });

  it("does not offer to block oneself", async () => {
    show();
    await name(1);
    await openActions(1);
    expect(item("menuitem", "people_block")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("keeps the dialog open with the reason when blocking is refused", async () => {
    server.refuseChange = "LAST_ADMIN";
    show();
    await name(2);
    await openActions(2);
    await userEvent.click(item("menuitem", "people_block"));
    await userEvent.click(screen.getByRole("button", { name: "people_block" }));
    expect(
      await within(screen.getByRole("alertdialog")).findByRole("alert"),
    ).toHaveTextContent("people_error_last_admin");
    await userEvent.click(
      screen.getByRole("button", { name: "common_cancel" }),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    ["LAST_ADMIN", "people_error_last_admin"],
    ["SELF_BLOCK", "people_error_self_block"],
    ["NOT_FOUND", "people_error_not_found"],
    ["BAD_USER_INPUT", "people_change_error"],
    // The server may have failed after saving: not a refusal.
    ["INTERNAL_SERVER_ERROR", "people_change_unknown"],
  ])("says why a role change failed (%s)", async (code, text) => {
    server.refuseChange = code;
    show();
    await name(2);
    await openActions(2);
    await userEvent.click(item("menuitemcheckbox", "role_admin"));
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
  });

  it("says a lost answer is unknown, and shows what the server holds", async () => {
    server.loseAnswer = true;
    show();
    await name(2);
    await openActions(2);
    await userEvent.click(item("menuitem", "people_block"));
    await userEvent.click(screen.getByRole("button", { name: "people_block" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "people_change_unknown",
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(within(row(2)).getByText("people_blocked")).toBeInTheDocument(),
    );
    expect(server.asked.filter((a) => a.name === "BlockProfile")).toHaveLength(
      1,
    );
  });

  it("reads itself again when giving up the admin role gets no answer", async () => {
    server.people[1].roles = ["ADMIN"];
    show();
    await name(1);
    await openActions(1);
    await userEvent.click(item("menuitemcheckbox", "role_admin"));
    server.permissions = [];
    server.loseAnswer = true;
    await userEvent.click(
      screen.getByRole("button", { name: "people_leave_admin" }),
    );
    expect(await screen.findByText("error_access_denied")).toBeInTheDocument();
  });

  it("takes a person out of a role-filtered page, cached variants included", async () => {
    server.people[1].roles = ["ADMIN", "USER"];
    const router = show("/people?role=ADMIN&sort=name");
    await name(2);
    // A second cached variant of the filtered list.
    router.history.push("/people?role=ADMIN");
    await waitFor(() =>
      expect(server.asked.filter((a) => a.name === "PeoplePage")).toHaveLength(
        2,
      ),
    );
    await name(2);
    await openActions(2);
    await userEvent.click(item("menuitemcheckbox", "role_admin"));
    await waitFor(() => gone(2));
    router.history.back();
    await waitFor(() =>
      expect(router.state.location.search).toHaveProperty("sort", "name"),
    );
    gone(2);
  });

  it("asks before giving up one's own admin role, then shuts the screen", async () => {
    server.people[1].roles = ["ADMIN"];
    show();
    await name(1);
    await openActions(1);
    await userEvent.click(item("menuitemcheckbox", "role_admin"));
    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "people_leave_admin_title",
    );
    server.permissions = [];
    await userEvent.click(
      screen.getByRole("button", { name: "people_leave_admin" }),
    );
    expect(await screen.findByText("error_access_denied")).toBeInTheDocument();
  });

  it("shuts the screen when the server says the permission is gone", async () => {
    show();
    await name(2);
    server.permissions = [];
    server.refuseChange = "FORBIDDEN";
    await openActions(2);
    await userEvent.click(item("menuitemcheckbox", "role_admin"));
    expect(await screen.findByText("error_access_denied")).toBeInTheDocument();
  });
});
