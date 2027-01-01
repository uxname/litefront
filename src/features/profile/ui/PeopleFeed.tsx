import { m } from "@generated/paraglide/messages";
import { Alert, AlertDescription, AlertTitle } from "@shared/ui/alert";
import { Badge } from "@shared/ui/badge";
import { Button } from "@shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@shared/ui/card";
import { LoadMore } from "@shared/ui/load-more";
import { Skeleton } from "@shared/ui/skeleton";
import { AlertCircle } from "lucide-react";
import type { FC } from "react";
import { roleLabel } from "../lib/role-label";
import { useCan } from "../lib/useCan";
import { usePeopleFeed } from "../lib/usePeopleFeed";

const Feed: FC = () => {
  const { people, hasMore, fetching, failed, more, retry } = usePeopleFeed();

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>
          <h2>{m.people_feed_title()}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4">
        {people ? (
          <ul className="w-full divide-y">
            {people.map((person) => (
              <li
                key={person.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <span className="min-w-0 truncate text-sm font-medium">
                  {person.displayName || m.people_no_name()}
                </span>
                <span className="flex flex-wrap gap-1">
                  {person.roles.map((role) => (
                    <Badge key={role} variant="secondary">
                      {roleLabel(role)}
                    </Badge>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          !failed && (
            <div className="w-full space-y-2" aria-busy="true">
              <span role="status" className="sr-only">
                {m.common_loading()}
              </span>
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-full" />
            </div>
          )
        )}
        {people && (
          <p role="status" className="text-sm text-muted-foreground">
            {m.people_feed_shown({ count: people.length })}
          </p>
        )}
        {failed ? (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertTitle>{m.people_load_error()}</AlertTitle>
            <AlertDescription>
              <Button variant="outline" size="sm" onClick={retry}>
                {m.action_retry()}
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          hasMore && <LoadMore pending={fetching} onMore={more} />
        )}
      </CardContent>
    </Card>
  );
};

/** Everybody, newest first, "load more". Nothing for a caller who may not see it. */
export const PeopleFeed: FC<{ auth: Parameters<typeof useCan>[0] }> = ({
  auth,
}) => (useCan(auth, "PROFILES_VIEW").allowed ? <Feed /> : null);
