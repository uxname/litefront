import { useCan, useMe } from "@features/profile";
import { PeoplePageDocument } from "@generated/graphql";
import { m } from "@generated/paraglide/messages";
import { Alert, AlertDescription, AlertTitle } from "@shared/ui/alert";
import { Button } from "@shared/ui/button";
import { Card } from "@shared/ui/card";
import { Pagination } from "@shared/ui/pagination";
import { Skeleton } from "@shared/ui/skeleton";
import { Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle } from "lucide-react";
import { type FC, useCallback, useEffect, useRef } from "react";
import { useQuery } from "urql";
import { errorCode } from "../lib/errors";
import { type PeopleSearch, queryVariables } from "../lib/search";
import { useAccessActions } from "../lib/useAccessActions";
import { AccessQuestion } from "./AccessQuestion";
import { PersonRow } from "./PersonRow";
import { Toolbar } from "./Toolbar";

// The search is about a person: in the body, not in an address a proxy logs.
const IN_BODY = { preferGetMethod: false } as const;

interface PeopleListProps {
  auth: Parameters<typeof useMe>[0];
  search: PeopleSearch;
}

export const PeopleList: FC<PeopleListProps> = ({ auth, search }) => {
  const navigate = useNavigate();
  const { me, refetch: refetchMe } = useMe(auth);
  const canManage = useCan(auth, "PROFILES_MANAGE").allowed;
  const [{ data, fetching, error }, refetch] = useQuery({
    query: PeoplePageDocument,
    variables: queryVariables(search),
    context: IN_BODY,
  });
  const list = data?.profilePage;

  const refused = useCallback(
    () => refetchMe({ requestPolicy: "network-only" }),
    [refetchMe],
  );
  const reload = () => refetch({ requestPolicy: "network-only" });
  const actions = useAccessActions(refused, reload);
  // Refused to read: what the caller may do has changed since it was asked.
  const forbidden = error !== undefined && errorCode(error) === "FORBIDDEN";
  useEffect(() => {
    if (forbidden) refused();
  }, [forbidden, refused]);

  // Any other filter or order starts again from the first page.
  const onChange = useCallback(
    (change: Partial<PeopleSearch>, options?: { replace: boolean }) => {
      void navigate({
        to: "/people",
        search: (previous) => ({ ...previous, page: undefined, ...change }),
        replace: options?.replace,
      });
    },
    [navigate],
  );
  const onSearch = useCallback(
    (q: string) => onChange({ q: q || undefined }, { replace: true }),
    [onChange],
  );

  // A change may take its row out of the list, and the focus with it.
  const region = useRef<HTMLDivElement>(null);
  const acted = useRef<string>(undefined);
  const trigger = (id: string) =>
    region.current?.querySelector<HTMLElement>(`[data-person="${id}"]`);
  useEffect(() => {
    const id = acted.current;
    if (id && list && !list.items.some((p) => p.id === id)) {
      acted.current = undefined;
      if (document.activeElement === document.body) region.current?.focus();
    }
  }, [list]);

  const pageCount = list ? Math.ceil(list.total / list.pageSize) : 0;
  const filtered = Boolean(search.q || search.role);
  const pageLink = (page: number, children: React.ReactNode) => (
    <Link
      to="/people"
      search={{ ...search, page: page > 1 ? page : undefined }}
    >
      {children}
    </Link>
  );

  return (
    <div className="space-y-4">
      <Toolbar search={search} onChange={onChange} onSearch={onSearch} />

      {actions.error && !actions.question && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>{actions.error}</AlertTitle>
        </Alert>
      )}

      <div
        ref={region}
        tabIndex={-1}
        aria-busy={fetching}
        className="space-y-4 rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        {error ? (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertTitle>
              {forbidden ? m.people_error_forbidden() : m.people_load_error()}
            </AlertTitle>
            {!forbidden && (
              <AlertDescription>
                <Button variant="outline" size="sm" onClick={reload}>
                  {m.action_retry()}
                </Button>
              </AlertDescription>
            )}
          </Alert>
        ) : !list || (fetching && list.items.length === 0) ? (
          <Card className="gap-4 px-6">
            <span role="status" className="sr-only">
              {m.common_loading()}
            </span>
            {["a", "b", "c"].map((row) => (
              <div key={row} className="space-y-2">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-4 w-3/5" />
              </div>
            ))}
          </Card>
        ) : list.items.length === 0 ? (
          <Card className="items-center gap-3 px-6 text-center">
            <p className="text-sm text-muted-foreground">
              {list.total > 0
                ? m.people_no_such_page()
                : filtered
                  ? m.people_no_match()
                  : m.people_empty()}
            </p>
            {(list.total > 0 || filtered) && (
              <Button variant="outline" asChild>
                {list.total > 0 ? (
                  pageLink(pageCount, m.people_last_page())
                ) : (
                  <Link to="/people">{m.people_clear_filters()}</Link>
                )}
              </Button>
            )}
          </Card>
        ) : (
          <>
            <p role="status" className="text-sm text-muted-foreground">
              {m.people_status({
                total: list.total,
                page: list.page,
                pages: pageCount,
              })}
            </p>
            <Card className={fetching ? "gap-0 py-0 opacity-60" : "gap-0 py-0"}>
              <ul className="divide-y">
                {list.items.map((person) => (
                  <PersonRow
                    key={person.id}
                    person={person}
                    self={person.id === me?.id}
                    canManage={canManage}
                    pending={actions.pendingId === person.id}
                    busy={actions.pendingId !== undefined}
                    onRoles={(roles) => {
                      acted.current = person.id;
                      if (person.id === me?.id && !roles.includes("ADMIN")) {
                        actions.ask({ kind: "leave-admin", person });
                      } else void actions.changeRoles(person, roles);
                    }}
                    onBlock={() => {
                      acted.current = person.id;
                      actions.ask({ kind: "block", person });
                    }}
                    onUnblock={() => {
                      acted.current = person.id;
                      void actions.unblock(person);
                    }}
                  />
                ))}
              </ul>
            </Card>
            {pageCount > 1 && (
              <Pagination
                page={list.page}
                pageCount={pageCount}
                link={pageLink}
              />
            )}
          </>
        )}
      </div>

      <AccessQuestion
        question={actions.question}
        pending={actions.pendingId !== undefined}
        error={actions.error}
        onConfirm={() => void actions.confirm()}
        onCancel={actions.cancel}
        onClosed={(id) => (trigger(id) ?? region.current)?.focus()}
      />
    </div>
  );
};
