import { act, cleanup, render, waitFor } from "@testing-library/react";
import { useAuth } from "react-oidc-context";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RequireAuth } from "./RequireAuth";

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
}));
vi.mock("@shared/config", () => ({
  env: { VITE_OIDC_AUTHORITY: "https://auth.test/oidc", VITE_BASE_URL: "" },
}));

const auth = (value: object) =>
  vi.mocked(useAuth).mockReturnValue({
    isLoading: false,
    isAuthenticated: false,
    ...value,
  } as never);

afterEach(cleanup);

describe("RequireAuth", () => {
  it("sends a guest to sign in, once", () => {
    const signinRedirect = vi.fn(() => new Promise(() => {}));
    auth({ signinRedirect });
    const { rerender } = render(<RequireAuth>page</RequireAuth>);
    auth({ signinRedirect, isLoading: true });
    rerender(<RequireAuth>page</RequireAuth>);
    expect(signinRedirect).toHaveBeenCalledOnce();
    // Not left in the history: Back from the IdP must not land here again.
    expect(signinRedirect).toHaveBeenCalledWith({
      redirectMethod: "replace",
      state: { returnTo: "/" },
    });
    expect(navigate).not.toHaveBeenCalled();
  });

  it("goes home when the user signs out, instead of signing back in", () => {
    const signinRedirect = vi.fn(async () => {});
    auth({ signinRedirect, isAuthenticated: true });
    const { rerender } = render(<RequireAuth>page</RequireAuth>);
    auth({ signinRedirect });
    rerender(<RequireAuth>page</RequireAuth>);
    expect(signinRedirect).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith({ to: "/", replace: true });
  });

  it("tries an unreachable IdP once per visit and goes home", async () => {
    // What react-oidc-context does: isLoading flips, the error lands in
    // `auth.error`, and the promise resolves to null.
    let settle: (v: null) => void = () => {};
    const signinRedirect = vi.fn(
      () =>
        new Promise((resolve) => {
          settle = resolve;
        }),
    );
    auth({ signinRedirect });
    const { rerender, unmount } = render(<RequireAuth>page</RequireAuth>);
    auth({ signinRedirect, isLoading: true });
    rerender(<RequireAuth>page</RequireAuth>);
    auth({ signinRedirect, error: new Error("down") });
    rerender(<RequireAuth>page</RequireAuth>);
    await act(async () => settle(null));
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith({ to: "/", replace: true }),
    );
    expect(signinRedirect).toHaveBeenCalledOnce();

    // `auth.error` stays set until a reload; the next visit still tries.
    unmount();
    render(<RequireAuth>page</RequireAuth>);
    expect(signinRedirect).toHaveBeenCalledTimes(2);
  });
});
