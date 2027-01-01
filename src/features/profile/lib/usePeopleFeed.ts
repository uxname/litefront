import { PeopleFeedDocument, type PeopleFeedQuery } from "@generated/graphql";
import { useRef, useState } from "react";
import { useQuery } from "urql";

const PAGE_SIZE = 20;

/**
 * A cursor list that grows. The cache joins the pages (shared/api/cache-config),
 * so only the latest cursor is kept here. A screen that changes what the list
 * holds must set it back to the first page.
 */
export const usePeopleFeed = () => {
  const [after, setAfter] = useState<string | null>(null);
  const [{ data, fetching, error }, refetch] = useQuery({
    query: PeopleFeedDocument,
    variables: { first: PAGE_SIZE, after },
  });
  // urql drops the data when a request fails: the rows already read stay.
  const last = useRef<PeopleFeedQuery>(undefined);
  if (data) last.current = data;
  const list = (data ?? last.current)?.profiles;

  return {
    people: list?.edges.map((edge) => edge.node),
    hasMore: list?.pageInfo.hasNextPage ?? false,
    fetching,
    failed: Boolean(error),
    more: () => setAfter(list?.pageInfo.endCursor ?? null),
    retry: () => refetch({ requestPolicy: "network-only" }),
  };
};
