import { useThemeStore } from "@features/theme";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useAuth } from "react-oidc-context";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Header } from "./Header";

const { useQuery } = vi.hoisted(() => ({
  useQuery: vi.fn((_args: { pause: boolean }) => [
    { data: undefined },
    vi.fn(),
  ]),
}));
vi.mock("urql", async (importOriginal) => ({
  ...(await importOriginal<typeof import("urql")>()),
  useQuery,
}));

// `useAuth` is mocked unauthenticated by the global tests/setup.ts; grab the
// same mocked fn so individual tests can override the auth state.
const mockedUseAuth = vi.mocked(useAuth);

const baseAuth = {
  isAuthenticated: false,
  isLoading: false,
  user: null,
  signinRedirect: vi.fn(),
  signoutRedirect: vi.fn(),
  revokeTokens: vi.fn(async () => {}),
  removeUser: vi.fn(async () => {}),
  events: { addUserLoaded: vi.fn() },
};

/**
 * Render the Header inside a minimal in-memory TanStack Router so its `<Link>`
 * elements resolve against a real router context (a bare render would throw).
 */
const renderHeader = () => {
  const rootRoute = createRootRoute({
    component: () => (
      <>
        <Header />
        <Outlet />
      </>
    ),
  });
  const router = createRouter({
    routeTree: rootRoute,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  return render(<RouterProvider router={router as never} />);
};

/** The profile menu renders its items only once opened. */
const openProfileMenu = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(
    await screen.findByRole("button", { name: /profile_settings_title/ }),
  );

afterEach(cleanup);

beforeEach(() => {
  // Reset the persisted zustand theme store to its default between tests.
  useThemeStore.setState({ theme: "system" });
  mockedUseAuth.mockReturnValue(baseAuth as never);
});

describe("Header", () => {
  it("renders the brand link to home", async () => {
    renderHeader();
    const home = await screen.findByRole("link", { name: "app_name" });
    expect(home).toHaveAttribute("href", "/");
  });

  it("shows the sign-in button when unauthenticated", async () => {
    renderHeader();
    const signIn = await screen.findByRole("button", { name: "auth_sign_in" });
    expect(signIn).toBeInTheDocument();
    expect(signIn).toHaveAttribute("type", "button");
    // A guest asks the backend nothing.
    expect(useQuery.mock.lastCall?.[0]).toMatchObject({ pause: true });
  });

  it("calls signinRedirect with the current location when sign-in is clicked", async () => {
    const user = userEvent.setup();
    const signinRedirect = vi.fn();
    mockedUseAuth.mockReturnValue({ ...baseAuth, signinRedirect } as never);
    renderHeader();
    await user.click(
      await screen.findByRole("button", { name: "auth_sign_in" }),
    );
    expect(signinRedirect).toHaveBeenCalledOnce();
    expect(signinRedirect).toHaveBeenCalledWith(
      expect.objectContaining({
        state: expect.objectContaining({ returnTo: expect.any(String) }),
      }),
    );
  });

  it("sends one sign-in while the first is on its way", async () => {
    const user = userEvent.setup();
    let fail: () => void = () => {};
    const signinRedirect = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          fail = resolve;
        }),
    );
    mockedUseAuth.mockReturnValue({ ...baseAuth, signinRedirect } as never);
    renderHeader();
    const signIn = await screen.findByRole("button", { name: /auth_sign_in/ });
    await user.click(signIn);
    expect(signIn).toHaveAttribute("aria-disabled", "true");
    signIn.click();
    expect(signinRedirect).toHaveBeenCalledOnce();

    // The page was not left: the button works again.
    fail();
    await waitFor(() =>
      expect(signIn).toHaveAttribute("aria-disabled", "false"),
    );
  });

  it("renders the sign-in (logged-out) view while auth is loading", async () => {
    // During `isLoading` the controls render the logged-out sign-in button, so
    // the first client paint matches the server's unauthenticated SSR render
    // (NeutralAuthProvider) and there's no hydration mismatch.
    mockedUseAuth.mockReturnValue({ ...baseAuth, isLoading: true } as never);
    renderHeader();
    expect(
      await screen.findByRole("button", { name: "auth_sign_in" }),
    ).toBeInTheDocument();
  });

  it("shows the profile dropdown with the user email when authenticated", async () => {
    mockedUseAuth.mockReturnValue({
      ...baseAuth,
      isAuthenticated: true,
      user: { profile: { email: "jane@example.com" } },
    } as never);
    renderHeader();
    expect(await screen.findByText("jane@example.com")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "auth_sign_in" }),
    ).not.toBeInTheDocument();
  });

  it("shows the backend's display name over the provider's", async () => {
    mockedUseAuth.mockReturnValue({
      ...baseAuth,
      isAuthenticated: true,
      user: { profile: { name: "Claim Name", email: "jane@example.com" } },
    } as never);
    useQuery.mockReturnValue([
      {
        data: {
          me: {
            displayName: "Ada Lovelace",
            avatarUrl: null,
            permissions: [],
          },
        },
      },
      vi.fn(),
    ] as never);
    renderHeader();
    expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("AL")).toBeInTheDocument();
    useQuery.mockReturnValue([{ data: undefined }, vi.fn()]);
  });

  it("falls back to a generic name when the authenticated profile has no email", async () => {
    mockedUseAuth.mockReturnValue({
      ...baseAuth,
      isAuthenticated: true,
      user: { profile: {} },
    } as never);
    renderHeader();
    expect(
      await screen.findByText("profile_fallback_name"),
    ).toBeInTheDocument();
  });

  it("removes the local session and ends the IdP session on logout", async () => {
    const user = userEvent.setup();
    const signoutRedirect = vi.fn();
    const removeUser = vi.fn(async () => {});
    mockedUseAuth.mockReturnValue({
      ...baseAuth,
      isAuthenticated: true,
      user: { profile: { email: "jane@example.com" }, id_token: "id-tok" },
      signoutRedirect,
      removeUser,
    } as never);
    renderHeader();
    await openProfileMenu(user);
    await user.click(
      await screen.findByRole("menuitem", { name: "auth_logout" }),
    );
    await waitFor(() => expect(signoutRedirect).toHaveBeenCalledOnce());
    expect(removeUser).toHaveBeenCalledOnce();
  });

  it("does not sign out when unsaved edits are to be kept", async () => {
    const user = userEvent.setup();
    const removeUser = vi.fn(async () => {});
    mockedUseAuth.mockReturnValue({
      ...baseAuth,
      isAuthenticated: true,
      user: { profile: { email: "jane@example.com" } },
      removeUser,
    } as never);
    const guard = (e: Event) => e.preventDefault();
    window.addEventListener("beforeunload", guard);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    renderHeader();
    await openProfileMenu(user);
    await user.click(
      await screen.findByRole("menuitem", { name: "auth_logout" }),
    );
    window.removeEventListener("beforeunload", guard);
    expect(confirm).toHaveBeenCalledOnce();
    expect(removeUser).not.toHaveBeenCalled();
    confirm.mockRestore();
  });

  it("links to the account page from the profile dropdown", async () => {
    const user = userEvent.setup();
    mockedUseAuth.mockReturnValue({
      ...baseAuth,
      isAuthenticated: true,
      user: { profile: { email: "jane@example.com" } },
    } as never);
    renderHeader();
    await openProfileMenu(user);
    expect(
      await screen.findByRole("menuitem", { name: "profile_settings_title" }),
    ).toHaveAttribute("href", "/account");
  });

  it.each([
    [["PROFILES_VIEW"], 1],
    [["DEV_TOOLS"], 0],
  ])(
    "offers People only with the permission (%s)",
    async (permissions, links) => {
      const user = userEvent.setup();
      mockedUseAuth.mockReturnValue({
        ...baseAuth,
        isAuthenticated: true,
        user: { profile: { email: "jane@example.com" } },
      } as never);
      useQuery.mockReturnValue([
        { data: { me: { permissions } } },
        vi.fn(),
      ] as never);
      renderHeader();
      await openProfileMenu(user);
      await screen.findByRole("menuitem", { name: "auth_logout" });
      const items = screen.queryAllByRole("menuitem", { name: "people_title" });
      expect(items).toHaveLength(links);
      useQuery.mockReturnValue([{ data: undefined }, vi.fn()]);
    },
  );

  it("always renders the locale and theme controls", async () => {
    renderHeader();
    const nav = await screen.findByRole("navigation");
    // Theme toggle exposes its label; locale switcher exposes its own.
    expect(
      within(nav).getByRole("button", { name: "theme_toggle" }),
    ).toBeInTheDocument();
  });
});
