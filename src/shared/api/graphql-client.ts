import { env } from "@shared/config";
import { logError } from "@shared/lib/logger";
import { cacheExchange } from "@urql/exchange-graphcache";
import { retryExchange } from "@urql/exchange-retry";
import { Client, errorExchange, fetchExchange } from "urql";
import { blockAccount } from "./account-blocked";
import { cacheConfig } from "./cache-config";

// Per-request abort deadline: a single request is given up after this long.
const REQUEST_TIMEOUT_MS = 15_000;
// Ceiling for the exponential retry backoff between attempts — a distinct
// concern from the per-request deadline above, so it gets its own constant.
const RETRY_MAX_DELAY_MS = 15_000;

// Not through `fetchOptions`: urql overwrites a signal given there with its own.
const fetchWithTimeout: typeof fetch = (input, init) => {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  return fetch(input, {
    ...init,
    signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
  });
};

export const createGraphQLClient = (accessToken?: string): Client => {
  return new Client({
    url: env.VITE_GRAPHQL_API_URL,
    fetch: fetchWithTimeout,
    exchanges: [
      // Normalized cache: entities are keyed by id, so a mutation returning an
      // updated Profile patches every query holding it (e.g. `me`) automatically.
      // Lists and what a change drops from them: ./cache-config.ts.
      cacheExchange(cacheConfig),
      errorExchange({
        onError: (error) => {
          if (
            error.graphQLErrors.some(
              (e) => e.extensions?.code === "ACCOUNT_BLOCKED",
            )
          ) {
            blockAccount();
          }
          logError("graphql_error", error, {
            tags: { source: "graphql" },
            extra: {
              message: error.message,
              // Never forward the whole `extensions` object — it can carry
              // sensitive server detail — but do keep `requestId` and `code`.
              // requestId is the key that joins this failure to the backend's
              // logs (see backend/docs/DEBUGGING.md); dropping it left a
              // user-reported error with no way back to the server side.
              graphQLErrors: error.graphQLErrors.map((e) => ({
                message: e.message,
                path: e.path,
                code: e.extensions?.code,
                requestId: e.extensions?.requestId,
              })),
              networkError: error.networkError
                ? error.networkError.message
                : undefined,
              // A refusal from in front of GraphQL (429, 503) has the id only here.
              requestId:
                error.response?.headers?.get("X-Request-Id") ?? undefined,
            },
          });
        },
      }),
      // Sits below errorExchange (closer to the network) so transient network
      // failures are retried with exponential backoff BEFORE the final error is
      // reported to Sentry — only genuinely failed requests get logged.
      retryExchange({
        initialDelayMs: 1000,
        maxDelayMs: RETRY_MAX_DELAY_MS,
        randomDelay: true,
        maxNumberAttempts: 3,
        // Retry only a read that failed at network level: a mutation may have
        // been applied before the connection dropped. GraphQL/business errors
        // are not retried. Neither is a 429, where a retry spends more of the same budget,
        // nor a timeout: three of them would keep the user waiting for a minute.
        retryIf: (error, operation) =>
          operation.kind === "query" &&
          Boolean(error?.networkError) &&
          error.response?.status !== 429 &&
          error.networkError?.name !== "TimeoutError",
      }),
      fetchExchange,
    ],
    fetchOptions: {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    },
    requestPolicy: "cache-and-network",
  });
};

export { Provider as GraphQLProvider } from "urql";
