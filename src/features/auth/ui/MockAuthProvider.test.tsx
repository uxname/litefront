import { act, renderHook } from "@testing-library/react";
import { useAuth } from "react-oidc-context";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MockAuthProvider } from "./MockAuthProvider";

vi.unmock("react-oidc-context");

const renderAuth = () =>
  renderHook(() => useAuth(), { wrapper: MockAuthProvider });

describe("MockAuthProvider", () => {
  beforeEach(() => localStorage.clear());

  it("signs in and out on request", async () => {
    const { result } = renderAuth();

    await act(() => result.current.signinRedirect());
    expect(result.current.isAuthenticated).toBe(true);
    expect(localStorage.getItem("isTestAuthenticated")).toBe("true");

    await act(() => result.current.signoutRedirect());
    expect(result.current.isAuthenticated).toBe(false);
    expect(localStorage.getItem("isTestAuthenticated")).toBeNull();
  });

  it("does not sign a guest in when a protected page forwards them", async () => {
    const { result } = renderAuth();

    await act(() =>
      result.current.signinRedirect({ redirectMethod: "replace" }),
    );

    expect(result.current.isAuthenticated).toBe(false);
  });

  it("follows another tab", () => {
    const { result } = renderAuth();
    const fromOtherTab = (newValue: string | null) =>
      act(() => {
        window.dispatchEvent(
          new StorageEvent("storage", { key: "isTestAuthenticated", newValue }),
        );
      });

    fromOtherTab("true");
    expect(result.current.isAuthenticated).toBe(true);
    fromOtherTab(null);
    expect(result.current.isAuthenticated).toBe(false);
  });
});
