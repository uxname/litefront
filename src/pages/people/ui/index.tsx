import { RequireAuth, useAuth } from "@features/auth";
import { useCan } from "@features/profile";
import { m } from "@generated/paraglide/messages";
import { Alert, AlertDescription, AlertTitle } from "@shared/ui/alert";
import { Button } from "@shared/ui/button";
import { Skeleton } from "@shared/ui/skeleton";
import { Link } from "@tanstack/react-router";
import { AppShell } from "@widgets/AppShell";
import { AlertCircle } from "lucide-react";
import type { FC } from "react";
import type { PeopleSearch } from "../lib/search";
import { PeopleList } from "./PeopleList";

/**
 * Only for who holds PROFILES_VIEW. This hides the screen; the server refuses the
 * data to everybody else whatever the screen does.
 */
const Gate: FC<{ search: PeopleSearch }> = ({ search }) => {
  const auth = useAuth();
  const { allowed, known, fetching, error, refetch } = useCan(
    auth,
    "PROFILES_VIEW",
  );

  if (allowed) return <PeopleList auth={auth} search={search} />;
  if (known) {
    return (
      <Alert>
        <AlertCircle />
        <AlertTitle>{m.error_access_denied()}</AlertTitle>
        <AlertDescription>
          {m.error_access_desc()}
          <Button variant="outline" size="sm" className="mt-2" asChild>
            <Link to="/">{m.back_to_home()}</Link>
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  if (error && !fetching) {
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertTitle>{m.profile_load_error()}</AlertTitle>
        <AlertDescription>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch({ requestPolicy: "network-only" })}
          >
            {m.action_retry()}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <div aria-busy="true">
      <span role="status" className="sr-only">
        {m.common_loading()}
      </span>
      <Skeleton className="h-24 w-full" />
    </div>
  );
};

export const PeoplePage: FC<{ search: PeopleSearch }> = ({ search }) => (
  <RequireAuth>
    <AppShell>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="mb-8 text-3xl font-black tracking-tight">
          {m.people_title()}
        </h1>
        <Gate search={search} />
      </div>
    </AppShell>
  </RequireAuth>
);
