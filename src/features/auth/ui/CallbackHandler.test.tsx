import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useAuth } from "react-oidc-context";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CALLBACK_TIMEOUT_MS, CallbackHandler } from "./CallbackHandler";

vi.mock("@shared/lib/sentry", () => ({ captureMessage: vi.fn() }));

const mockedUseAuth = vi.mocked(useAuth);
const signinRedirect = vi.fn();

beforeEach(() => {
  mockedUseAuth.mockReturnValue({ signinRedirect, error: undefined } as never);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("CallbackHandler", () => {
  it("shows a loader while the code exchange runs", () => {
    render(<CallbackHandler />);
    expect(
      screen.getByRole("status", { name: "auth_verifying" }),
    ).toBeInTheDocument();
  });

  it("shows the failure and a way to start over when the exchange fails", async () => {
    const user = userEvent.setup();
    mockedUseAuth.mockReturnValue({
      signinRedirect,
      error: {
        message: "invalid_grant",
        innerError: { state: { returnTo: "/account" } },
      },
    } as never);
    render(<CallbackHandler />);

    expect(
      screen.getByRole("heading", { name: "auth_callback_error_title" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "auth_callback_error_desc",
    );
    expect(screen.queryByText(/invalid_grant/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "auth_sign_in" }));
    // Still headed where the user wanted to go.
    expect(signinRedirect).toHaveBeenCalledExactlyOnceWith({
      state: { returnTo: "/account" },
    });
  });

  it("keeps the destination when the next attempt never left this screen", async () => {
    const user = userEvent.setup();
    mockedUseAuth.mockReturnValue({
      signinRedirect,
      error: {
        source: "signinRedirect",
        innerError: new Error("down"),
        args: { state: { returnTo: "/account" } },
      },
    } as never);
    render(<CallbackHandler />);

    await user.click(screen.getByRole("button", { name: "auth_sign_in" }));
    expect(signinRedirect).toHaveBeenCalledExactlyOnceWith({
      state: { returnTo: "/account" },
    });
  });

  it("gives up waiting after the timeout instead of spinning forever", () => {
    vi.useFakeTimers();
    render(<CallbackHandler />);
    act(() => {
      vi.advanceTimersByTime(CALLBACK_TIMEOUT_MS);
    });
    expect(
      screen.getByRole("heading", { name: "auth_callback_error_title" }),
    ).toBeInTheDocument();
  });
});
