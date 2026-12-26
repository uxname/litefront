import type { AuthContextProps } from "react-oidc-context";

/** How long sign-out waits for the IdP to confirm revocation. */
export const REVOKE_TIMEOUT_MS = 3000;

type SignOutAuth = Pick<
  AuthContextProps,
  "user" | "events" | "revokeTokens" | "removeUser" | "signoutRedirect"
>;

/**
 * Remove the user from this browser for good. A token renewal or a revocation
 * still in flight stores the user again when it ends, so every user loaded after
 * this is removed too. Signing in again loads a new page, which has no such
 * listener.
 *
 * shortcut: a renewal of another tab that outlasts both the sign-out and a new
 * sign-in ends that new session too; tell sessions apart if anyone meets it.
 */
export const endLocalSession = async (
  auth: Pick<AuthContextProps, "events" | "removeUser">,
): Promise<void> => {
  auth.events.addUserLoaded(() => void auth.removeUser());
  await auth.removeUser();
};

/**
 * Sign out so that the local session always ends: revoke the tokens at the IdP
 * (best effort), remove them from this browser — which also signs the other
 * tabs out, see AuthObserver — then end the IdP session.
 *
 * Not the library's `revokeTokensOnSignout`: it revokes first and removes the
 * user after, so a failed revocation (IdP down, CORS, no revocation endpoint)
 * aborted the whole sign-out and left the tokens in localStorage. A hung
 * revocation request is not waited on past {@link REVOKE_TIMEOUT_MS} either.
 */
export const signOut = async (auth: SignOutAuth): Promise<void> => {
  const idTokenHint = auth.user?.id_token;
  try {
    await Promise.race([
      auth.revokeTokens(),
      new Promise((resolve) => setTimeout(resolve, REVOKE_TIMEOUT_MS)),
    ]);
  } catch {
    // Best effort: the tokens still expire, and the local copy goes below.
  }
  await endLocalSession(auth);
  await auth.signoutRedirect({ id_token_hint: idTokenHint });
};
