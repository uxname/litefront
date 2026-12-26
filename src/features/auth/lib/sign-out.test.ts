import { describe, expect, it, vi } from "vitest";
import { REVOKE_TIMEOUT_MS, signOut } from "./sign-out";

const authWith = (revoke: () => Promise<void>) => ({
  user: { id_token: "id-tok" },
  events: { addUserLoaded: vi.fn() },
  revokeTokens: vi.fn(revoke),
  removeUser: vi.fn(async () => {}),
  signoutRedirect: vi.fn(async () => {}),
});

describe("signOut", () => {
  // With revokeTokensOnSignout the library revoked first and removed the user
  // after — so a failed revocation (IdP down, CORS, no revocation endpoint)
  // aborted sign-out and left the tokens in localStorage.
  it("removes the local session even when revocation fails", async () => {
    const auth = authWith(async () => {
      throw new TypeError("Failed to fetch");
    });

    await signOut(auth as never);

    expect(auth.removeUser).toHaveBeenCalledOnce();
    expect(auth.signoutRedirect).toHaveBeenCalledWith({
      id_token_hint: "id-tok",
    });
  });

  it("revokes, then removes, then ends the IdP session", async () => {
    const order: string[] = [];
    const auth = {
      user: { id_token: "id-tok" },
      events: { addUserLoaded: vi.fn() },
      revokeTokens: vi.fn(async () => {
        order.push("revoke");
      }),
      removeUser: vi.fn(async () => {
        order.push("remove");
      }),
      signoutRedirect: vi.fn(async () => {
        order.push("redirect");
      }),
    };

    await signOut(auth as never);

    expect(order).toEqual(["revoke", "remove", "redirect"]);
  });

  // A renewal in flight at that moment writes the user back into localStorage.
  it("removes a user that is stored again after the sign-out", async () => {
    const auth = authWith(async () => {});
    await signOut(auth as never);
    expect(auth.removeUser).toHaveBeenCalledOnce();

    for (const [onUserLoaded] of auth.events.addUserLoaded.mock.calls) {
      onUserLoaded();
    }
    expect(auth.removeUser).toHaveBeenCalledTimes(2);
  });

  // A hung revocation request (IdP stalled, no fetch timeout) kept the tokens
  // stored until the browser gave up on it.
  it("stops waiting for a hung revocation", async () => {
    vi.useFakeTimers();
    try {
      const auth = authWith(() => new Promise<void>(() => {}));

      const done = signOut(auth as never);
      await vi.advanceTimersByTimeAsync(REVOKE_TIMEOUT_MS);
      await done;

      expect(auth.removeUser).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
