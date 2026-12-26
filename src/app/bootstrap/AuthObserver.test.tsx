import { cleanup, render } from "@testing-library/react";
import { useAuth } from "react-oidc-context";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthObserver } from "./AuthObserver";

// Sentry is a thin re-export of the SDK; a no-op spy is enough to assert the
// observability wiring without pulling in the real client. `logError` reports
// through it, so spying here covers both the console line and the Sentry copy.
const { setUser, captureException } = vi.hoisted(() => ({
  setUser: vi.fn(),
  captureException: vi.fn(),
}));
vi.mock("@shared/lib/sentry", () => ({ setUser, captureException }));
const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock("@shared/ui/sonner", () => ({ toast: { error: toastError } }));

const mockedUseAuth = vi.mocked(useAuth);

const baseAuth = {
  isAuthenticated: false,
  isLoading: false,
  user: null,
  error: undefined,
  events: undefined,
};

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mockedUseAuth.mockReturnValue(baseAuth as never);
});

describe("AuthObserver", () => {
  it("renders no markup", () => {
    const { container } = render(<AuthObserver />);
    expect(container).toBeEmptyDOMElement();
  });

  it("sets the Sentry user to the subject only (no PII) when logged in", () => {
    mockedUseAuth.mockReturnValue({
      ...baseAuth,
      user: {
        profile: {
          sub: "user-1",
          email: "jane@example.com",
          preferred_username: "jane",
        },
      },
    } as never);
    render(<AuthObserver />);
    // Only the opaque subject is sent — email/username PII must not be forwarded.
    expect(setUser).toHaveBeenCalledWith({ id: "user-1" });
  });

  it("clears the Sentry user when logged out", () => {
    render(<AuthObserver />);
    expect(setUser).toHaveBeenCalledWith(null);
  });

  // react-oidc-context never throws these, so the global boundary cannot see
  // them: this component is the only thing that reports them at all.
  it("reports an OIDC error", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const error = new Error("oidc boom");
    mockedUseAuth.mockReturnValue({ ...baseAuth, error } as never);

    render(<AuthObserver />);

    expect(consoleError).toHaveBeenCalledWith("auth_error", {}, error);
    expect(captureException).toHaveBeenCalledWith(error, undefined);
    expect(toastError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("keeps the ID token of a failed sign-out out of the report", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const innerError = new Error("No end session endpoint");
    mockedUseAuth.mockReturnValue({
      ...baseAuth,
      error: {
        name: "Error",
        message: innerError.message,
        innerError,
        source: "signoutRedirect",
        args: { id_token_hint: "SECRET" },
      },
    } as never);

    render(<AuthObserver />);

    expect(captureException).toHaveBeenCalledWith(innerError, undefined);
    expect(JSON.stringify(captureException.mock.calls)).not.toContain("SECRET");
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("SECRET");
    consoleError.mockRestore();
  });

  it("says so when the sign-in page cannot be opened, on every attempt", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const failed = () =>
      mockedUseAuth.mockReturnValue({
        ...baseAuth,
        error: { ...new Error("down"), source: "signinRedirect" },
      } as never);
    failed();
    const { rerender } = render(<AuthObserver />);
    rerender(<AuthObserver />);
    expect(toastError).toHaveBeenCalledExactlyOnceWith("auth_sign_in_error");

    failed();
    rerender(<AuthObserver />);
    expect(toastError).toHaveBeenCalledTimes(2);
    consoleError.mockRestore();
  });

  it("subscribes to silent-renew errors and reports them", () => {
    let registered: ((e: Error) => void) | undefined;
    const addSilentRenewError = vi.fn((cb: (e: Error) => void) => {
      registered = cb;
    });
    const removeSilentRenewError = vi.fn();
    mockedUseAuth.mockReturnValue({
      ...baseAuth,
      events: { addSilentRenewError, removeSilentRenewError },
    } as never);

    const { unmount } = render(<AuthObserver />);
    expect(addSilentRenewError).toHaveBeenCalledOnce();

    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const renewError = new Error("renew failed");
    registered?.(renewError);
    expect(consoleError).toHaveBeenCalledWith(
      "auth_silent_renew_failed",
      {},
      renewError,
    );
    expect(captureException).toHaveBeenCalledWith(renewError, undefined);
    consoleError.mockRestore();

    unmount();
    expect(removeSilentRenewError).toHaveBeenCalledOnce();
  });

  // Tokens live in localStorage, shared by every tab: signing out in one tab
  // removes them, and every other tab must drop its in-memory copy too
  // instead of calling the API with it until it expires.
  it("signs this tab out when another tab removes the stored user", () => {
    const removeUser = vi.fn();
    const addUserLoaded = vi.fn();
    mockedUseAuth.mockReturnValue({
      ...baseAuth,
      user: { profile: { sub: "user-1" } },
      events: { addUserLoaded },
      removeUser,
    } as never);
    render(<AuthObserver />);

    window.dispatchEvent(
      new StorageEvent("storage", { key: "some-other-key", newValue: null }),
    );
    expect(removeUser).not.toHaveBeenCalled();

    window.dispatchEvent(
      new StorageEvent("storage", {
        key: "oidc.user:https://auth.test/oidc:test-client",
        newValue: null,
      }),
    );
    expect(removeUser).toHaveBeenCalledOnce();

    // A token renewal in flight here would store the user again.
    addUserLoaded.mock.calls[0][0]();
    expect(removeUser).toHaveBeenCalledTimes(2);
  });
});
