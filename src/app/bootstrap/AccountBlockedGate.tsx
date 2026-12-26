import { signOut, useAuth } from "@features/auth";
import { m } from "@generated/paraglide/messages";
import { useAccountBlocked } from "@shared/api";
import { Alert, AlertDescription, AlertTitle } from "@shared/ui/alert";
import { Button } from "@shared/ui/button";
import { Ban, LogOut } from "lucide-react";
import { type FC, type ReactNode, useEffect, useRef } from "react";

/**
 * Replaces the whole app with an explanation once the account is blocked. With
 * the pages unmounted nothing refetches, and no `RequireAuth` is left to start
 * a new sign-in while the sign-out is under way.
 */
export const AccountBlockedGate: FC<{ children: ReactNode }> = ({
  children,
}) => {
  const auth = useAuth();
  const blocked = useAccountBlocked();
  const wasSignedIn = useRef(false);
  const signingOut = useRef(false);

  // The session ended elsewhere (another tab signed out): reload, or this screen
  // stays up and its button would end whatever session comes next.
  useEffect(() => {
    if (!blocked) return;
    if (auth.isAuthenticated) wasSignedIn.current = true;
    else if (wasSignedIn.current && !signingOut.current) {
      window.location.replace("/");
    }
  }, [blocked, auth.isAuthenticated]);

  if (!blocked) return children;

  const handleSignOut = async () => {
    // Our own sign-out drops the user first: a reload then would cut it short.
    signingOut.current = true;
    await signOut(auth);
    // A redirect to the IdP never resolves, so this runs only when the page was
    // not left (mock mode, unreachable IdP): reload to get the app back.
    window.location.replace("/");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted p-4">
      <div className="w-full max-w-md space-y-4">
        <h1 className="text-2xl font-bold">{m.account_blocked_title()}</h1>
        <Alert variant="destructive">
          <Ban />
          <AlertTitle>{m.account_blocked_desc()}</AlertTitle>
          <AlertDescription>{m.account_blocked_help()}</AlertDescription>
        </Alert>
        <Button onClick={() => void handleSignOut()}>
          <LogOut />
          {m.auth_logout()}
        </Button>
      </div>
    </main>
  );
};
