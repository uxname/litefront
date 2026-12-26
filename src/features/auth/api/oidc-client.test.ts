import { UserManager, type UserManagerSettings } from "oidc-client-ts";
import { describe, expect, it, vi } from "vitest";
import { getOidcConfig } from "./oidc-client";

describe("getOidcConfig", () => {
  // Revocation runs from signOut() (lib/sign-out.ts), best effort. The
  // library's own revokeTokensOnSignout aborted the whole sign-out — tokens
  // left in localStorage — whenever the revocation request failed.
  it("leaves revocation to signOut instead of the library's all-or-nothing flag", () => {
    const settings = getOidcConfig() as UserManagerSettings;
    expect(settings.revokeTokensOnSignout).toBeFalsy();
  });

  it("gives up on an identity server that never answers", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    );
    try {
      const manager = new UserManager(getOidcConfig() as UserManagerSettings);
      const failed = vi.fn();
      manager.metadataService.getMetadata().catch(failed);
      await vi.advanceTimersByTimeAsync(20_000);
      expect(failed).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });
});
