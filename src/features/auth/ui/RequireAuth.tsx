import { m } from "@generated/paraglide/messages";
import { PageLoader } from "@shared/ui/page-loader";
import { useNavigate } from "@tanstack/react-router";
import { type FC, type ReactNode, useEffect, useRef, useState } from "react";
import { useAuth } from "../api/oidc-client";

/**
 * Shows its children to a signed-in user and sends a guest to sign in. Wrap a
 * protected page's content in it: the content must not mount, nor fire its
 * queries, before the user is authenticated.
 */
export const RequireAuth: FC<{ children: ReactNode }> = ({ children }) => {
  const auth = useAuth();
  const navigate = useNavigate();

  // Client-side auth gate. The route is `ssr: false`, so the guard runs only in
  // the browser where the real OIDC context is live.
  const wasSignedIn = useRef(false);
  const signInStarted = useRef(false);
  const [signInReturned, setSignInReturned] = useState(false);
  useEffect(() => {
    if (auth.isLoading) return;
    if (auth.isAuthenticated) {
      wasSignedIn.current = true;
      return;
    }
    // Signed out here or in another tab: leave. Starting a sign-in now would race
    // the sign-out and get the user back in while the IdP session still lives.
    // `signInReturned` is a sign-in that never left the page: the IdP is
    // unreachable (react-oidc-context sets `auth.error`, which AuthObserver
    // reports; it does not throw), or the mock provider, which ignores this
    // automatic sign-in. The next visit mounts afresh and tries again.
    if (wasSignedIn.current || signInReturned) {
      // Replace: Back to this page would only run into the same dead end again.
      void navigate({ to: "/", replace: true });
      return;
    }
    if (signInStarted.current) return;
    signInStarted.current = true;
    // `returnTo` is consumed by `history.replace()` in AppProviders, which takes a
    // router path - an absolute URL would land on a 404. Same as HeaderControls.
    void auth
      .signinRedirect({
        // This page only forwards to the IdP: left in the history, it would send
        // the user back there on every press of Back.
        redirectMethod: "replace",
        state: {
          returnTo: window.location.pathname + window.location.search,
        },
      })
      .then(() => setSignInReturned(true));
  }, [
    auth.isLoading,
    auth.isAuthenticated,
    auth.signinRedirect,
    signInReturned,
    navigate,
  ]);

  if (auth.isLoading || !auth.isAuthenticated) {
    return <PageLoader label={m.common_loading()} />;
  }

  return children;
};
