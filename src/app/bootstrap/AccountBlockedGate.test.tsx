import { createGraphQLClient, useAccountBlocked } from "@shared/api";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useAuth } from "react-oidc-context";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountBlockedGate } from "./AccountBlockedGate";

vi.mock("@shared/lib/sentry", () => ({ captureException: vi.fn() }));
const { signOut } = vi.hoisted(() => ({ signOut: vi.fn(async () => {}) }));
vi.mock("@features/auth", async () => ({
  useAuth: (await import("react-oidc-context")).useAuth,
  signOut,
}));

afterEach(() => {
  cleanup();
  useAccountBlocked.setState(false, true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("AccountBlockedGate", () => {
  it("replaces the app when the backend refuses a blocked account, and signs out", async () => {
    vi.mocked(useAuth).mockReturnValue({} as never);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi.fn(async () =>
      Response.json({
        data: null,
        errors: [
          {
            message: "account blocked",
            extensions: { code: "ACCOUNT_BLOCKED", statusCode: 403 },
          },
        ],
      }),
    );
    const replace = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("location", { replace });

    render(<AccountBlockedGate>the app</AccountBlockedGate>);
    expect(screen.getByText("the app")).toBeTruthy();

    await createGraphQLClient().query("{ __typename }", {}).toPromise();

    fireEvent.click(await screen.findByRole("button", { name: "auth_logout" }));
    expect(screen.queryByText("the app")).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain(
      "account_blocked_desc",
    );
    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(signOut).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("reloads when the session ends in another tab", () => {
    const replace = vi.fn();
    vi.stubGlobal("location", { replace });
    vi.mocked(useAuth).mockReturnValue({ isAuthenticated: true } as never);
    useAccountBlocked.setState(true, true);
    const view = render(<AccountBlockedGate>the app</AccountBlockedGate>);

    vi.mocked(useAuth).mockReturnValue({ isAuthenticated: false } as never);
    view.rerender(<AccountBlockedGate>the app</AccountBlockedGate>);

    expect(replace).toHaveBeenCalledWith("/");
  });
});
