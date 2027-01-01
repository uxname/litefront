import { createGraphQLClient, GraphQLProvider } from "@shared/api";
import { cleanup, configure, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PeopleFeed } from "./PeopleFeed";

const server = { permissions: ["PROFILES_VIEW"], failNext: false };

const edge = (id: number) => ({
  __typename: "AdminProfileEdge",
  cursor: `c${id}`,
  node: {
    __typename: "AdminProfile",
    id: String(id),
    createdAt: "2024-05-01T10:00:00Z",
    oidcSub: `sub-${id}`,
    displayName: `Person ${id}`,
    roles: ["USER"],
    blockedAt: null,
  },
});

const fakeFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(String(input));
  const body = init?.body
    ? JSON.parse(String(init.body))
    : {
        operationName: url.searchParams.get("operationName"),
        variables: JSON.parse(url.searchParams.get("variables") ?? "{}"),
      };
  const reply = (data: object | null, errors?: object[]) =>
    new Response(JSON.stringify({ data, errors }), {
      headers: { "content-type": "application/json" },
    });
  if (body.operationName === "Me") {
    return reply({
      me: {
        __typename: "Profile",
        id: "1",
        roles: ["USER"],
        permissions: server.permissions,
        avatarUrl: null,
        displayName: null,
        bio: null,
        createdAt: "2024-05-01T10:00:00Z",
        updatedAt: "2024-05-01T10:00:00Z",
      },
    });
  }
  if (server.failNext) {
    server.failNext = false;
    return reply(null, [{ message: "no" }]);
  }
  const second = body.variables?.after === "c2";
  return reply({
    profiles: {
      __typename: "AdminProfileConnection",
      edges: (second ? [3] : [1, 2]).map(edge),
      pageInfo: {
        __typename: "PageInfo",
        hasNextPage: !second,
        endCursor: second ? "c3" : "c2",
      },
    },
  });
};

const show = () =>
  render(
    <GraphQLProvider value={createGraphQLClient("token")}>
      <PeopleFeed auth={{ isAuthenticated: true }} />
    </GraphQLProvider>,
  );

beforeEach(() => {
  vi.stubGlobal("fetch", fakeFetch);
  server.permissions = ["PROFILES_VIEW"];
  server.failNext = false;
});

// A whole screen with its router and cache: slow to draw on a loaded machine.
configure({ asyncUtilTimeout: 5000 });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PeopleFeed", () => {
  it("adds the next page under the first, then stops offering", async () => {
    show();
    await screen.findByText("Person 2");
    await userEvent.click(
      screen.getByRole("button", { name: "list_load_more" }),
    );
    await screen.findByText("Person 3");
    expect(screen.getByText("Person 1")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(
      screen.queryByRole("button", { name: "list_load_more" }),
    ).not.toBeInTheDocument();
  });

  it("keeps the rows when the next page fails, and tries again", async () => {
    show();
    await screen.findByText("Person 2");
    server.failNext = true;
    await userEvent.click(
      screen.getByRole("button", { name: "list_load_more" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "people_load_error",
    );
    expect(screen.getByText("Person 1")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "action_retry" }));
    await screen.findByText("Person 3");
    expect(screen.getByText("Person 1")).toBeInTheDocument();
  });

  it("shows nothing to who may not see people", async () => {
    server.permissions = [];
    const { container } = show();
    await new Promise((done) => setTimeout(done, 50));
    expect(container).toBeEmptyDOMElement();
  });
});
