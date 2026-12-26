import {
  AUTH_CONFIG_KEYWORDS,
  ERROR_REGEX,
  ErrorCategory,
} from "./errorConfig";

/**
 * The category a backend error code stands for, or `undefined` for a code that
 * names no category of ours (`BAD_USER_INPUT`, anything a future backend adds).
 * `TOO_MANY_REQUESTS` is SERVER for its advice: wait a few minutes.
 */
const categoryOfCode = (code: unknown): ErrorCategory | undefined => {
  switch (code) {
    case "UNAUTHENTICATED":
      return ErrorCategory.AUTH;
    case "FORBIDDEN":
      return ErrorCategory.ACCESS;
    case "INTERNAL_SERVER_ERROR":
    case "SERVICE_UNAVAILABLE":
    case "TOO_MANY_REQUESTS":
      return ErrorCategory.SERVER;
    // Their texts hold sizes, which the message rules would read as statuses.
    case "BAD_REQUEST":
    case "PAYLOAD_TOO_LARGE":
      return ErrorCategory.UNKNOWN;
    default:
      return undefined;
  }
};

/**
 * The category stated by a failed GraphQL response, when it states one.
 *
 * The backend puts a machine-readable `extensions.code` on every GraphQL error
 * (`backend/internal/graph/errors.go`), and urql hands those errors over on
 * `graphQLErrors`. That is a fact about what happened; the message rules below
 * are a guess at it, so the code is asked first.
 *
 * Duck-typed on purpose, like `extractRequestId`: `shared/ui` must not depend on
 * the GraphQL client's types.
 */
const categoryFromGraphQLErrors = (error: Error): ErrorCategory | undefined => {
  const { graphQLErrors } = error as { graphQLErrors?: unknown };
  if (!Array.isArray(graphQLErrors)) return undefined;

  for (const gqlError of graphQLErrors) {
    const code = (gqlError as { extensions?: { code?: unknown } } | null)
      ?.extensions?.code;
    const category = categoryOfCode(code);
    if (category) return category;
  }
  return undefined;
};

/**
 * The category of a refusal from in front of GraphQL (the rate limiter, a proxy).
 * urql reports it as "[Network] Too Many Requests", which the message rules would
 * call a lost connection, but it keeps the HTTP response next to it.
 */
const categoryFromResponse = (error: Error): ErrorCategory | undefined => {
  const status = (error as { response?: { status?: unknown } | null }).response
    ?.status;
  if (typeof status !== "number") return undefined;
  if (status === 401) return ErrorCategory.AUTH;
  if (status === 403) return ErrorCategory.ACCESS;
  if (status === 429 || status >= 500) return ErrorCategory.SERVER;
  return undefined;
};

export const detectErrorCategory = (error: Error): ErrorCategory => {
  const stated =
    categoryFromGraphQLErrors(error) ?? categoryFromResponse(error);
  if (stated) return stated;

  // Everything that is not a coded GraphQL error — OIDC failures, render
  // errors, a network failure (urql prefixes those with "[Network]") — is
  // classified by what its message says.
  const message = error.message.toLowerCase();
  const match = message.match(ERROR_REGEX);
  const statusCode = match ? Number(match[1]) : null;

  const rules = [
    {
      match: () =>
        message.includes("unauthorized") ||
        message.includes("jwt") ||
        statusCode === 401,
      category: ErrorCategory.AUTH,
    },
    {
      match: () => message.includes("forbidden") || statusCode === 403,
      category: ErrorCategory.ACCESS,
    },
    {
      match: () => AUTH_CONFIG_KEYWORDS.some((kw) => message.includes(kw)),
      category: ErrorCategory.AUTH_CONFIG,
    },
    {
      match: () =>
        message.includes("network") ||
        message.includes("fetch") ||
        statusCode === 503,
      category: ErrorCategory.NETWORK,
    },
    {
      match: () => statusCode && statusCode >= 500,
      category: ErrorCategory.SERVER,
    },
  ];

  return rules.find((r) => r.match())?.category ?? ErrorCategory.UNKNOWN;
};
