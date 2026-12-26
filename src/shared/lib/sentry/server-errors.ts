import { getRequest } from "@tanstack/react-start/server";
import { captureServerException } from "./server";

// The plain console until takeOverConsoleErrors() keeps the original here.
let print = (line: string): void => console.error(line);

// One crash can arrive twice: React reports it, then the render rejects with it.
const reported = new WeakSet<object>();

/**
 * One JSON line with `level`, and one event in the error tracker. The log
 * collector parses nothing but such lines, and the "any ERROR line" alert is
 * built on them (meta ADR-0009).
 */
export const logServerError = async (
  error: unknown,
  request?: Request,
): Promise<void> => {
  if (typeof error === "object" && error !== null) {
    if (reported.has(error)) return;
    reported.add(error);
  }
  print(
    JSON.stringify({
      level: "ERROR",
      msg: request ? "ssr_render_failed" : "server_error",
      // Method and path answer the first question a reader has: "on what?". Path
      // only: a query string can carry tokens and PII.
      ...(request && {
        method: request.method,
        path: new URL(request.url).pathname,
      }),
      error: error instanceof Error ? error.stack : String(error),
    }),
  );
  await captureServerException(error);
};

const currentRequest = (): Request | undefined => {
  try {
    return getRequest();
  } catch {
    return undefined; // Outside a request, as in a failed timer.
  }
};

/**
 * Sends everything the server writes to `console.error` through
 * {@link logServerError}. A component that throws during the server render is
 * known only there: React leaves the page to the browser and the answer stays
 * 200, and TanStack offers no hook, it calls `console.error` itself.
 */
export const takeOverConsoleErrors = (): void => {
  print = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    const error = args.find((arg) => arg instanceof Error);
    void logServerError(error ?? args.map(String).join(" "), currentRequest());
  };
};
