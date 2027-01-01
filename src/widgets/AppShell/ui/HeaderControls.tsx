import { signOut, useAuth } from "@features/auth";
import { LocaleSwitcher } from "@features/locale";
import { UserAvatar, useCan, useMe } from "@features/profile";
import { ThemeToggle } from "@features/theme";
import { m } from "@generated/paraglide/messages";
import { confirmLeave } from "@shared/lib/confirm-leave";
import { captureMessage } from "@shared/lib/sentry";
import { Button } from "@shared/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@shared/ui/dropdown-menu";
import { Spinner } from "@shared/ui/spinner";
import { Link } from "@tanstack/react-router";
import { ChevronDown, LogIn, LogOut, Settings, Users } from "lucide-react";
import { type FC, useState } from "react";

/**
 * Right-hand control cluster of the {@link Header}: locale switcher, theme
 * toggle, and the auth-dependent area (profile dropdown / sign-in button).
 *
 * Auth state drives only two branches: authenticated → profile, otherwise →
 * sign-in. The transient `isLoading` state intentionally renders the sign-in
 * (logged-out) markup so the first client paint matches the server's
 * unauthenticated SSR render — avoiding a hydration mismatch (the server uses
 * NeutralAuthProvider; the real OIDC context resolves after hydration).
 */
export const HeaderControls: FC = () => {
  const auth = useAuth();
  const [signingIn, setSigningIn] = useState(false);

  // Plain functions on purpose: `auth` is a new object on every context change,
  // so useCallback(…, [auth]) never reused anything.
  const handleSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      // Remember the current location so the post-login callback returns here.
      await auth.signinRedirect({
        state: { returnTo: window.location.pathname + window.location.search },
      });
    } finally {
      // Reached only when the page was not left: AuthObserver says why.
      setSigningIn(false);
    }
  };

  const handleSignOut = () => {
    // Ask here: signing out unmounts the form before its own guard can.
    if (!confirmLeave()) return;
    captureMessage("Auth: sign-out initiated", { level: "info" });
    void signOut(auth);
  };

  const { avatarUrl, displayName } = useMe(auth);
  const seesPeople = useCan(auth, "PROFILES_VIEW").allowed;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <LocaleSwitcher />
      <ThemeToggle />

      {auth.isAuthenticated ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="rounded-full pl-1">
              <UserAvatar src={avatarUrl} name={displayName} />
              {/* On phones the avatar is enough: the name is hidden visually only. */}
              <span className="sr-only text-xs font-semibold sm:not-sr-only sm:max-w-30 sm:truncate">
                {displayName || m.profile_fallback_name()}
              </span>
              {/* Not aria-label: the visible name must stay in the name (WCAG 2.5.3). */}
              <span className="sr-only">{m.profile_settings_title()}</span>
              <ChevronDown className="size-3 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem asChild>
              <Link to="/account">
                <Settings />
                {m.profile_settings_title()}
              </Link>
            </DropdownMenuItem>
            {seesPeople && (
              <DropdownMenuItem asChild>
                <Link to="/people">
                  <Users />
                  {m.people_title()}
                </Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={handleSignOut}>
              <LogOut />
              {m.auth_logout()}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        // While auth is still loading a signed-in user briefly sees this button
        // too: the server renders signed-out (NeutralAuthProvider), and the
        // first client paint must match it or hydration fails.
        <Button size="sm" aria-disabled={signingIn} onClick={handleSignIn}>
          {signingIn ? <Spinner /> : <LogIn />}
          {m.auth_sign_in()}
        </Button>
      )}
    </div>
  );
};
