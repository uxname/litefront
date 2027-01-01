# Architecture — SSR, FSD, and how to add things

## SSR (TanStack Start) — read before touching routing, entry or auth

This app runs **server-side rendered** via TanStack Start (Vite plugin + Nitro
`node-server`). Public routes render on the server; auth-only routes opt out with
`ssr: false`.

- **Entry files** (wired by the Start plugin): `src/router.tsx` exports `getRouter()`;
  `src/client.tsx` hydrates and runs browser-only side effects (Sentry, react-scan);
  `src/server.ts` is the SSR handler (wraps Start's handler in Paraglide's locale
  middleware); `src/start.ts` sets `defaultSsr: true`. There is **no** `main.tsx` and
  **no** `index.html` — `src/routes/__root.tsx` renders the whole `<html>` document.
- **Providers** (auth + GraphQL) are injected via the router's `Wrap` option in
  `src/app/bootstrap/AppProviders.tsx` (isomorphic): the server renders
  `NeutralAuthProvider` (always logged-out, SSR-safe); the client mounts the real
  `react-oidc-context` `AuthProvider`, or `MockAuthProvider` when `VITE_MOCK_AUTH`.
  OIDC is browser-only, so `getOidcConfig()` is lazy.
- **The `window` guardrail in [AGENTS.md](../AGENTS.md#guardrails) covers error
  fallbacks too.** It bit twice: the error boundary's own fallback crashed the server
  render.
- **Hydration safety**: auth-dependent UI must render its logged-out markup while
  `isLoading` (see `HeaderControls`) so the first client paint matches the server's
  neutral render. `MockAuthProvider` defers its `localStorage` read to an effect for
  the same reason.
- A blocked account (`ACCOUNT_BLOCKED`, or `/upload`'s own "Account is blocked" 403) sets the flag in `shared/api`;
  `AccountBlockedGate` then replaces the whole app until a sign-out reloads the page.
- **FOUC**: the theme is applied pre-paint by a blocking inline script in
  `__root.tsx`; after hydration the store in `src/features/theme` owns it, writing
  the *resolved* theme (`light`/`dark` — the choice may also be `system`, which
  follows the OS) to `data-theme` on the document element, persisting the choice and re-applying it on
  rehydrate; the locale is resolved server-side from the `PARAGLIDE_LOCALE` cookie,
  so `<html lang>` and messages agree on hydration. The theme key exists in **four**
  places — the store, that inline script, and the two e2e specs that seed it
  (`tests/e2e/agent-screens.spec.ts`, `tests/e2e/a11y.spec.ts`) — keep them
  identical. (`scripts/rename-project.sh` in the meta-repo renames all four.)
- **Security/caching headers** are Nitro `routeRules` in `vite.config.ts` (not a web
  server). `robots.txt` is a static file in `public/`. There is no sitemap plugin.
- **Dev console noise**: `src/app/strip-dangling-sourcemaps.plugin.ts` suppresses
  `Failed to load source map … ENOENT` from `@tanstack/*-start*` packages shipping
  sourcemap comments without the `.map` files. Don't remove it or the dev log fills
  with false errors.

### Locale (Paraglide) — resolution order and changing it

Messages live in `messages/{en,ru}.json`; generated accessors in
`src/generated/paraglide`. The switcher is `src/features/locale`. Strategy order is set
in `vite.config.ts`:

```ts
strategy: ["cookie", "localStorage", "preferredLanguage", "baseLocale"]
```

- **`cookie` is first** because it is the only writable strategy the SSR server can
  read (Paraglide middleware in `src/server.ts`), so server render and client hydration
  agree on the locale. `setLocale` writes both cookie and localStorage, so an explicit
  choice wins over the browser language on reload.
- **`baseLocale` ("en") must stay last.** It is the guaranteed fallback: any unsupported
  locale is validated away by `toLocale()` and falls through to `en`. Remove it and
  `getLocale()` can throw "No locale found".
- A key missing from a non-base locale compiles to an alias of the base message, so
  untranslated strings render in English instead of breaking. Keep `en.json` and
  `ru.json` at full key parity anyway.
- Changing the strategy requires a **dev-server restart / rebuild** — it is compiled
  into `src/generated/paraglide/runtime.js`.
- **Adding a language:** add the code to `locales` in `project.inlang/settings.json`,
  create `messages/<locale>.json`, rebuild. `LocaleSwitcher` lists every locale
  automatically via `Intl.DisplayNames`.

Writing the strings themselves — key naming, tone, which files a new key must land in —
is in [DESIGN.md](./DESIGN.md).

## Feature-Sliced Design

| Layer | Path | May import from |
|---|---|---|
| `app` | `src/app/` | anything |
| `pages` | `src/pages/` | widgets, features, entities, shared |
| `widgets` | `src/widgets/` | features, entities, shared |
| `features` | `src/features/` | entities, shared |
| `entities` | `src/entities/` | shared only |
| `shared` | `src/shared/` | nothing internal |

Steiger (`npm run lint:fsd`) enforces this, **including imports written through
`@…/*` aliases** — run it after creating or moving a slice.

Two things it does *not* cover, so watch them by hand:

- **`src/routes/` is not an FSD layer.** It is the one place that may reference every
  layer, and it is unchecked. Keep route files to `createFileRoute` + `head()` +
  a component imported from `pages/` or a feature slice — nothing else.
  (`src/generated/` and `src/graphql/` are outside the layers too, but they are
  generated output and query documents — nothing to structure.)
- Segment names must describe **purpose**, not contents. `providers`, `hooks`,
  `utils`, `helpers`, `types` are rejected by the FSD plugin — that is why the app
  layer's segment is `bootstrap`, not `providers`.

### Slice structure

```
src/<layer>/<slice>/
  index.ts        # public API — the ONLY entry other slices import
  ui/             # components
  model/          # store, types, business logic
  api/            # data access (GraphQL documents + urql hooks live behind this)
  lib/            # slice-local helpers
```

Cross-slice imports go through `index.ts`. Reaching into `…/model/store` from another
slice is a boundary violation even when it type-checks.

Path aliases (`tsconfig.json`): `@shared/*`, `@entities/*`, `@features/*`,
`@widgets/*`, `@pages/*`, `@generated/*`. `knip.json` duplicates this
list — add new aliases to both or knip reports phantom dead code.

## How to add things

- **A page/route** → `src/routes/<name>.tsx` with `createFileRoute` and `head()`
  (title + description + `robots` for private pages); put the component in
  `src/pages/<name>/`. The route tree (`src/generated/routeTree.gen.ts`) is generated
  by the Start plugin on dev/build — never edit it. Add the path to the `ROUTES`
  lists of `tests/e2e/a11y.spec.ts` and `tests/e2e/agent-screens.spec.ts`: nothing
  fails when a page is missing there, it just goes unchecked.
- **A protected page** → mark the route `ssr: false` and wrap the page's content
  in `RequireAuth` (`@features/auth`). There is no server session and no `context.auth` on
  the router; `beforeLoad` + `context.auth` was removed.
- **A shared UI component** → `npx shadcn add <name>` writes `src/shared/ui/<name>.tsx`;
  finish it as a [*trio*](./TESTING.md#the-trio-rule), which also gives the directory
  shape for a component of our own. Tokens and the CLI's quirks: [DESIGN.md](./DESIGN.md).
- **The page frame** → every page renders inside `AppShell` (`src/widgets/AppShell`:
  skip link, header, `<main>`, footer); a page supplies only its own content.
- **A store** → Zustand in `src/<layer>/<slice>/model/store.ts`, exported from the
  slice's `index.ts`; subscribe with a **selector** (`useX(s => s.field)`) so
  unrelated updates don't re-render. Persisted stores must re-apply their side
  effects on rehydrate.
- **A GraphQL operation** → write it in `src/graphql/**/*.graphql`, run `npm run gen`
  (needs the backend running — see the meta-repo's cross-project notes). The codegen
  emits one typed `<Name>Document` per operation and **no hooks**: pass the document
  to urql's own `useQuery({ query: MeDocument })` / `useMutation(UpdateProfileDocument)`
  and data and variables are inferred from it. Do that from the slice's `api/` or
  `lib/` segment, never directly in `ui/`.
- **A GraphQL subscription** → not wired yet; the backend serves them, this client does
  not. The first one needs the `graphql-ws` package, urql's `subscriptionExchange` in
  `src/shared/api/graphql-client.ts` with the access token in `connection_init`, and the
  API's `ws(s)://` origin in `connect-src` (`src/shared/config/csp.ts`) — an `https:`
  source does not allow `wss:`.
- **An environment variable** → `runtimeShape` in `src/shared/config/env.ts`,
  `.env.example`, both compose files (`npm run compose:check` compares them) and
  `PUBLISHED_KEYS` in `src/shared/config/runtime-config.test.ts`. A value the backend
  must agree on also goes to the meta-repo's `docs/ENV-CONTRACT.md`.

## Permissions and lists — copy the People screen

### What only some people may see

- Ask with `useCan(auth, "PROFILES_VIEW")` (`@features/profile`); it reads
  `me.permissions`. **It only hides.** The server is the guard: it refuses the request
  whatever the screen shows, so never treat a hidden button as protection.
- Hide both ways in: the menu entry (`HeaderControls`) and the page (the gate in
  `src/pages/people/ui/index.tsx`, which also says "access denied" to a typed address).
  The gate mounts the content only when allowed, so nothing is asked for in vain.
- A `FORBIDDEN` answer means the permissions changed since `me` was read: re-read `me`.
- Give every error code of a mutation its own sentence
  (`src/pages/people/lib/errors.ts`). **No answer is not a refusal:** after a lost
  connection or an `INTERNAL_SERVER_ERROR` the change may have been saved, so say it is
  unknown, read the data again, and never send the mutation a second time by itself.

### A list

| | Numbered pages | "Load more" |
|---|---|---|
| For | tables an administrator searches and comes back to | feeds, anything read from the top down |
| Copy | `src/pages/people` (`profilePage`) | `src/features/profile/ui/PeopleFeed.tsx`, shown on `/playground` (`profiles`) |
| Block | `@shared/ui/pagination` | `@shared/ui/load-more` |

- **Numbered:** page, search, filter and sort live in the address: parse it in
  `lib/search.ts`, hand it to the route's `validateSearch`. **Return every key, with
  `undefined` for a bad value; never leave a key out.** The router lays the result over
  the raw address, so a left-out key keeps what was typed (`?role=ROOT` reaches the
  server). A unit test of the parser cannot see this: open a bad address in an E2E test.
  **What is in the address gets logged:** a reload or a shared link sends it to the
  frontend server and every proxy on the way, and their access logs keep it (sending the
  API request as POST, as `PeopleList` does, does not change that). Keep a sensitive
  search or filter in component state instead; it is then lost on reload.
  A new filter or order goes back to page 1; typing replaces the history entry.
  Handle four states: loading, error with retry, nothing matches, page no longer exists.
- **Load more:** add `relayPagination()` for the field in
  `src/shared/api/cache-config.ts` and **always send `first`**: a page cached with no
  arguments is skipped and the list stays empty. Keep the rows when a next page fails.
- **After a mutation** the cache patches an item by `__typename` and `id` in every list.
  It cannot move the item in or out of one: in `cache-config.ts`, drop every cached
  argument variant whose filter or order the change touches (`accessChanged`). A
  "load more" list with such a filter, on the same screen as the change, must also set
  its cursor back to the first page.
- List wrappers (connection, edge, page) have no `id`: give them `() => null` keys there.

Code style and TypeScript conventions: [CODING_STANDARDS.md](./CODING_STANDARDS.md).
