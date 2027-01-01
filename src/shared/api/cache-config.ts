import type { Cache, cacheExchange } from "@urql/exchange-graphcache";
import { relayPagination } from "@urql/exchange-graphcache/extras";

const LISTS = ["profiles", "profilePage"];

/**
 * A role or block change. The person is patched in every cached list by id; what
 * a patch cannot do is move them in or out of a list filtered by role, so those
 * are dropped, every page and argument variant of them.
 */
const accessChanged = (
  _result: unknown,
  args: Record<string, unknown>,
  cache: Cache,
): void => {
  for (const field of cache.inspectFields("Query")) {
    const filter = field.arguments?.filter as { role?: unknown } | undefined;
    if (LISTS.includes(field.fieldName) && filter?.role) {
      cache.invalidate("Query", field.fieldName, field.arguments ?? undefined);
    }
  }
  // One's own change: what the caller may do has changed too.
  const me = cache.resolve("Query", "me");
  if (typeof me === "string" && cache.resolve(me, "id") === args.id) {
    cache.invalidate("Query", "me");
  }
};

export const cacheConfig: Parameters<typeof cacheExchange>[0] = {
  keys: {
    // Wrappers of a list have no identity of their own.
    AdminProfileConnection: () => null,
    AdminProfileEdge: () => null,
    AdminProfilePage: () => null,
    PageInfo: () => null,
  },
  // "Load more": the cursor pages of one filter and order read as one list.
  resolvers: { Query: { profiles: relayPagination() } },
  updates: {
    Mutation: {
      setProfileRoles: accessChanged,
      blockProfile: accessChanged,
      unblockProfile: accessChanged,
    },
  },
};
