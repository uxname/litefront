import { buildCsp, CSP_NONCE_HEADER, env, newCspNonce } from "@shared/config";
import {
  logServerError,
  takeOverConsoleErrors,
} from "@shared/lib/sentry/server-errors";
import type { Register } from "@tanstack/react-router";
import {
  createStartHandler,
  defaultStreamHandler,
  type RequestHandler,
} from "@tanstack/react-start/server";
import { cookieMaxAge, cookieName } from "./generated/paraglide/runtime";
import { paraglideMiddleware } from "./generated/paraglide/server";

// Custom SSR entry: wrap Start's request handler in Paraglide's server
// middleware so the server resolves the locale from the request (PARAGLIDE_LOCALE
// cookie, then Accept-Language) and sets up the AsyncLocalStorage context that
// `getLocale()` reads during render. Without this the server always renders
// `baseLocale` ("en"), which mismatches a ru client on hydration.
const handler = createStartHandler((context) => {
  // A loader that threw is rendered as the error screen with a 500 and written
  // nowhere: its error is only on the match.
  for (const match of context.router.state.matches) {
    if (match.status === "error") {
      void logServerError(match.error, context.request);
    }
  }
  return defaultStreamHandler(context);
});

// `vite dev` keeps the readable console.
if (!import.meta.env.DEV) takeOverConsoleErrors();

// Enforced in built images; report-only under `vite dev`, whose HMR client and
// devtools inject scripts no nonce covers.
const CSP_HEADER = import.meta.env.DEV
  ? "Content-Security-Policy-Report-Only"
  : "Content-Security-Policy";

const fetch: RequestHandler<Register> = (request, opts) =>
  paraglideMiddleware(
    request,
    async ({ request: localizedRequest, locale }) => {
      // One nonce per response. The render reads it from this header (see
      // router.tsx) to stamp every inline script it emits; the header is set,
      // not appended, so a client-sent value never survives.
      const nonce = newCspNonce();
      const headers = new Headers(localizedRequest.headers);
      headers.set(CSP_NONCE_HEADER, nonce);

      // `opts` is `undefined` in practice (no required RequestOptions), but is
      // forwarded to honor the handler signature.
      let response: Response;
      try {
        response = await handler(
          new Request(localizedRequest, { headers }),
          opts as never,
        );
      } catch (error) {
        // A rejected SSR render would otherwise propagate to Nitro with no
        // app-level fallback (and lose the Set-Cookie below). Return a minimal
        // 500 so the server stays responsive.
        await logServerError(error, request);
        return new Response("Internal Server Error", {
          status: 500,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }

      response.headers.set(CSP_HEADER, buildCsp(nonce, env));
      // Unique per request (the nonce) and varying by locale cookie and
      // Accept-Language: no shared cache may store or replay a page. Hashed
      // /assets/** keep their immutable caching (vite.config.ts routeRules).
      response.headers.set("Cache-Control", "no-store");
      response.headers.set("Vary", "Cookie, Accept-Language");

      // Persist the server-resolved locale into the PARAGLIDE_LOCALE cookie on the
      // first visit (when no cookie is present yet). `cookie` is the first strategy
      // on the client, so hydration reads back the exact locale the server rendered
      // with — preventing a mismatch when the request's Accept-Language and the
      // browser's navigator.language disagree. A user's explicit choice (which
      // already sets the cookie via setLocale) is never overwritten. The lifetime
      // is Paraglide's own `cookieMaxAge` — the one setLocale writes in the
      // browser — so the two ways this cookie is set agree on when it expires.
      const hasLocaleCookie = request.headers
        .get("cookie")
        ?.includes(`${cookieName}=`);
      if (!hasLocaleCookie) {
        response.headers.append(
          "Set-Cookie",
          `${cookieName}=${locale}; Path=/; Max-Age=${cookieMaxAge}; SameSite=Lax`,
        );
      }
      return response;
    },
  );

export default { fetch };
