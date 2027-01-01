import { Client, type CombinedError } from "urql";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Sentry is a side-effecting dependency (network/transport). The error exchange
// reports through `logError`, whose only side-effecting dependency is
// captureException, so a no-op spy is enough.
vi.mock("@shared/lib/sentry", () => ({
  captureException: vi.fn(),
}));

// Spy on urql's Client constructor while keeping the real implementation, so
// `instanceof Client` still holds AND we can inspect the config it was built with.
const clientSpy = vi.fn();
// The error exchange keeps its onError in a closure; catch it on the way in so
// the tests can fire an error at it. vi.hoisted: the mock factory below runs
// before this file's own statements.
const exchange = vi.hoisted(() => ({
  onError: undefined as ((error: CombinedError) => void) | undefined,
}));
vi.mock("urql", async (importOriginal) => {
  const actual = await importOriginal<typeof import("urql")>();
  class SpiedClient extends actual.Client {
    constructor(args: ConstructorParameters<typeof actual.Client>[0]) {
      clientSpy(args);
      super(args);
    }
  }
  return {
    ...actual,
    Client: SpiedClient,
    errorExchange: (options: { onError: (error: CombinedError) => void }) => {
      exchange.onError = options.onError;
      return actual.errorExchange(options);
    },
  };
});

import { captureException } from "@shared/lib/sentry";
import { createGraphQLClient } from "./graphql-client";

afterEach(() => {
  vi.clearAllMocks();
});

describe("createGraphQLClient", () => {
  beforeEach(() => {
    clientSpy.mockClear();
  });

  it("returns a urql Client instance", () => {
    const client = createGraphQLClient();
    expect(client).toBeTruthy();
    expect(client).toBeInstanceOf(Client);
  });

  it("configures the client with the GraphQL API url from env", () => {
    createGraphQLClient();
    expect(clientSpy).toHaveBeenCalledOnce();
    expect(clientSpy.mock.calls[0][0]).toMatchObject({
      url: "http://localhost:4000/graphql",
    });
  });

  it("uses the cache-and-network request policy", () => {
    createGraphQLClient();
    expect(clientSpy.mock.calls[0][0]).toMatchObject({
      requestPolicy: "cache-and-network",
    });
  });

  it("builds without throwing when no access token is provided", () => {
    expect(() => createGraphQLClient()).not.toThrow();
  });

  it("builds without throwing when an access token is provided", () => {
    expect(() => createGraphQLClient("test-token")).not.toThrow();
  });

  it("sets the Authorization header when an access token is provided", () => {
    createGraphQLClient("test-token");
    const args = clientSpy.mock.calls[0][0];
    expect(args.fetchOptions).toMatchObject({
      headers: { Authorization: "Bearer test-token" },
    });
  });

  it("omits the Authorization header when no access token is provided", () => {
    createGraphQLClient();
    const args = clientSpy.mock.calls[0][0];
    expect(args.fetchOptions.headers).toEqual({});
  });

  it("reports a GraphQL error with the graphql source tag", () => {
    createGraphQLClient();
    const error = {
      message: "GraphQL Error",
      graphQLErrors: [{ message: "Some graphql error" }],
      networkError: undefined,
    } as unknown as CombinedError;

    exchange.onError?.(error);

    expect(captureException).toHaveBeenCalledWith(error, {
      tags: { source: "graphql" },
      extra: {
        message: "GraphQL Error",
        graphQLErrors: [{ message: "Some graphql error" }],
        networkError: undefined,
      },
    });
  });

  it("reports a network error by its message", () => {
    createGraphQLClient();
    const error = {
      message: "Network failure",
      graphQLErrors: [],
      networkError: new Error("Failed to fetch"),
    } as unknown as CombinedError;

    exchange.onError?.(error);

    expect(captureException).toHaveBeenCalledWith(
      error,
      expect.objectContaining({
        extra: expect.objectContaining({ networkError: "Failed to fetch" }),
      }),
    );
  });
});

// Against the real client: urql puts a signal of its own over one given in
// `fetchOptions`, so a deadline set there never fired.
describe("a request that fails below GraphQL", () => {
  const answer = (fetchMock: typeof fetch) => {
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
    return createGraphQLClient().query("{ __typename }", {}).toPromise();
  };

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("gives up on a silent server after the deadline, without a retry", async () => {
    const deadline = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
    const fetchMock = vi.fn(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal.addEventListener("abort", () =>
            reject(init.signal.reason),
          );
        }),
    );

    const result = answer(fetchMock);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    deadline.abort(new DOMException("timed out", "TimeoutError"));

    expect((await result).error?.networkError?.name).toBe("TimeoutError");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("does not repeat a 429, and reports the request id of its header", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response('{"statusCode":429,"message":"Too Many Requests"}', {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "X-Request-Id": "req-429",
          },
        }),
    );

    expect((await answer(fetchMock)).error?.response?.status).toBe(429);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(captureException).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        extra: expect.objectContaining({ requestId: "req-429" }),
      }),
    );
  });

  it("repeats a lost connection", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const result = answer(fetchMock);
    await vi.runAllTimersAsync();
    expect((await result).error?.networkError?.message).toBe("Failed to fetch");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  // The server may have applied it before the connection dropped.
  it("sends a mutation once when the connection is lost", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", fetchMock);
    const result = createGraphQLClient()
      .mutation("mutation { touch }", {})
      .toPromise();
    await vi.runAllTimersAsync();
    expect((await result).error?.networkError?.message).toBe("Failed to fetch");
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
