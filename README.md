# ![Logo](./.github/logo.png)

![Vite](https://img.shields.io/badge/Vite-8.x-blue?logo=vite&logoColor=white)
![React](https://img.shields.io/badge/React-19-blue?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-7.x-blue?logo=typescript)
![License](https://img.shields.io/badge/License-MIT-brightgreen)

This is the **frontend half of [LiteStack](https://github.com/uxname/LiteStack)** — the backend
half is [LiteEnd-Go](https://github.com/uxname/LiteEnd-Go), and the whole stack comes up
from the meta-repo (see its README). It also runs on its own — see "Standalone use" below.

A modern, scalable, and developer-friendly frontend boilerplate powered by **Vite, React 19, GraphQL, and TypeScript**. Built with the **[Feature-Sliced Design](https://feature-sliced.design)** methodology and pre-configured **OIDC Authentication**.

## Overview

LiteFront is a lightweight and performant frontend boilerplate designed for building fast, efficient, and well-structured web applications. It integrates a modern toolchain to provide an exceptional developer experience (DX) right out of the box.

- **🚀 Performance**: Fast development server and optimized builds thanks to **Vite**.
- **🔒 Security**: Enterprise-grade authentication via **OpenID Connect (OIDC)**.
- **🧩 Scalability**: **Feature-Sliced Design** ensures your project stays organized and maintainable as it grows.
- **✅ Reliability**: Type-safety with **TypeScript**, code quality enforced by **Biome**, and pre-commit checks with **Lefthook**.
- **🧪 Test-Ready**: Unit testing with **Vitest** and End-to-End testing with **Playwright** are pre-configured.

## Tech Stack

| Category                 | Technology                                                                                              |
|:-------------------------|:--------------------------------------------------------------------------------------------------------|
| **Core**                 | [Vite](https://vitejs.dev), [React 19](https://react.dev), [TypeScript](https://www.typescriptlang.org) |
| **SSR / Routing**        | [TanStack Start](https://tanstack.com/start) + [TanStack Router](https://tanstack.com/router) (SSR, type-safe) |
| **Authentication**       | [react-oidc-context](https://github.com/authts/react-oidc-context) (OAuth 2.0 / OIDC)                   |
| **Data Fetching**        | [GraphQL](https://graphql.org) with [URQL Client](https://formidable.com/open-source/urql)              |
| **State Management**     | [Zustand](https://github.com/pmndrs/zustand)                                                            |
| **Styling**              | [Tailwind CSS v4](https://tailwindcss.com)                                                              |
| **UI Components**        | [shadcn/ui](https://ui.shadcn.com/) on [Radix](https://www.radix-ui.com/) (copied into `src/shared/ui`)   |
| **Internationalization** | [Paraglide JS](https://inlang.com/m/gerre34r/library-inlang-paraglideJs) (Type-safe)                    |
| **Code Generation**      | [GraphQL Code Generator](https://the-guild.dev/graphql/codegen)                                         |
| **Linting/Formatting**   | [Biome](https://biomejs.dev), [Stylelint](https://stylelint.io), [Knip](https://knip.dev), [Steiger](https://github.com/nicokant/steiger)               |
| **Git Hooks**            | [Lefthook](https://github.com/evilmartians/lefthook)                                                    |
| **Testing**              | [Vitest](https://vitest.dev) (Unit), [Playwright](https://playwright.dev) (E2E)                         |
| **Component Dev**        | [Storybook](https://storybook.js.org)                                                                   |
| **Performance / DX**      | [React Scan](https://react-scan.com) (Performance debugging)                                            |
| **Deployment**           | [Docker](https://www.docker.com) — Node SSR server ([Nitro](https://nitro.build) `node-server`)         |

## Architecture

This boilerplate uses **[Feature-Sliced Design (FSD)](https://feature-sliced.design)**, a methodology for structuring frontend applications. It helps to keep the codebase clean, scalable, and easy to navigate by organizing code into layers (`shared`, `entities`, `features`, `widgets`, `pages`, `app`).

Three directories under `src/` sit outside the layers on purpose — `generated/` (codegen
output), `graphql/` (its query documents) and `routes/` (file-based routing); the seven
files in `src/` itself are entry points.

## Key Features

- **Secure Authentication**: Fully integrated OIDC/OAuth 2.0 flow with PKCE, automatic token renewal, and `RequireAuth` for protected routes.
- **Protected Routes Example**: Includes a demo `/account` route that requires authentication and displays user profile data.
- **🌍 Type-Safe I18n**: Built-in internationalization powered by **Paraglide JS**, offering full type safety, tree-shaking, and small bundle size.
- **Automated Type Generation**: `npm run gen` generates TypeScript types from your GraphQL schema.
- **Runtime Configuration**: The public `VITE_*` values are read from the environment when the server boots (`src/shared/config/env.ts`), so one built image runs in any environment. A missing required variable stops the server at startup with the variable's name, instead of breaking a page later.
- **Server-Side Rendering**: Public pages are server-rendered via **TanStack Start** (Nitro `node-server`) for fast first paint and SEO; auth-only routes opt out with `ssr: false`.
- **Production-Optimized**: Multi-stage Dockerfile producing a small, self-contained Node SSR image (`.output`).
- **Image Optimization**: Automatic image optimization at build time with `vite-plugin-image-optimizer`.
- **Dead Code & Dependency Analysis**: Keeps the codebase clean with **Knip** by detecting unused files, exports, and dependencies.
- **Architectural Linting**: Strict FSD boundaries enforced by **Steiger**.
- **Performance Debugging**: Built-in **React Scan** for debugging performance and unexpected renders in development mode.

## Configuration

The application requires the following environment variables for the OIDC authentication to work correctly. Set them however you like — a `.env` file is one way, exported variables are another; the server reads them from its environment when it boots.

| Variable                 | Description                                                  | Example                                         |
|:-------------------------|:-------------------------------------------------------------|:------------------------------------------------|
| `VITE_OIDC_AUTHORITY`    | The OIDC endpoint of your Logto tenant (another provider: see "Custom Authentication") | `https://your-app.logto.app/oidc`               |
| `VITE_OIDC_CLIENT_ID`    | The Client ID of your application registered in the provider | `abc123xyz...`                                  |
| `VITE_OIDC_REDIRECT_URI` | The callback URL where the user is redirected after login    | `http://localhost:3000/callback`                |
| `VITE_OIDC_SCOPE`        | The scopes to request                                        | `openid profile offline_access`                 |
| `VITE_OIDC_API_RESOURCE` | API resource indicator. Sent on both the authorize and token requests so the access token is a JWT whose `aud` equals the backend's `OIDC_AUDIENCE` | `http://localhost:4000` |
| `VITE_GRAPHQL_API_URL`   | URL of your GraphQL API                                      | `http://localhost:4000/graphql`                 |
| `VITE_BASE_URL`          | Base URL of the application (E2E base URL, and used to build OIDC redirect targets — an empty value breaks sign-out) | `http://localhost:3000`                        |
| `VITE_MOCK_AUTH`         | **Build-time.** Bypasses real OIDC entirely (dev/E2E only — **never ship it enabled**) | `false`                        |
| `VITE_APP_VERSION`       | Version string surfaced in the UI and error-tracker releases | build metadata                 |
| `VITE_APP_ENV`           | **Runtime.** Environment error reports are filed under; empty falls back to the build mode | `staging` |
| `PORT`                   | The port the application will run on                         | `3000`                                          |
| `VITE_SENTRY_DSN`        | **Runtime.** DSN of the error tracker (GlitchTip, Sentry-compatible) | `https://key@glitchtip.example/1`         |
| `VITE_SENTRY_URL`        | **Build-time.** Error tracker base URL for the source-map upload; empty means sentry.io | `https://glitchtip.example` |
| `VITE_SENTRY_ORG`        | **Build-time.** Sentry organization slug (source maps)        | `your-org`                                      |
| `VITE_SENTRY_PROJECT`    | **Build-time.** Sentry project name (source maps)             | `your-project`                                  |
| `VITE_SENTRY_AUTH_TOKEN` | **Build-time.** Token for uploading source maps               | `sntrys_...`                                    |

### Logto Provider Setup

`.env.example` ships a placeholder client ID, so real sign-in needs your own application. The
env vars only tell the app *where* the provider is — register the app in the Logto Console too:

1. **Create a `Single Page App`** (Applications → Create). PKCE-based, no client secret. Copy its
   **App ID** into `VITE_OIDC_CLIENT_ID`.
2. **Redirect URIs** (app settings): sign-in `http://localhost:3000/callback` (= `VITE_OIDC_REDIRECT_URI`),
   post sign-out `http://localhost:3000`. Add production URLs when you deploy.
3. **Register an API Resource** (Console → API Resources → Create). Set its **API Identifier** to
   exactly `VITE_OIDC_API_RESOURCE` (e.g. `http://localhost:4000`, no trailing slash), then enable
   the resource's **Default API** toggle. Without a resource-bound token Logto issues an *opaque*
   token the backend can't verify → `401 Unauthorized`.

> **Three values must match exactly:** `VITE_OIDC_API_RESOURCE` (frontend) == `OIDC_AUDIENCE`
> (backend) == the API Identifier in Logto.
>
> `VITE_OIDC_AUTHORITY` is the **OIDC endpoint** — the Logto base URL plus `/oidc`
> (e.g. `https://auth.example.com/oidc`). The frontend sends the `resource` on both the authorize
> and token requests (see `src/features/auth/api/oidc-client.ts`); sending it only on authorize
> yields an opaque token.

### Local mock mode

To work without any identity provider, set `VITE_MOCK_AUTH=true` in `.env` and restart
`npm run start:dev` (a production build bakes it in, so rebuild). "Sign in" then signs you in as a
fixed test user, with no password. The backend must run in its own mock mode
(`OIDC_MOCK_ENABLED=true`) to accept that user. The `VITE_OIDC_*` variables must still be set; the
placeholders are enough. Never ship a build with it on.

## Custom Authentication

Sign-in is built for **Logto** through `react-oidc-context`. Its code lives in `src/features/auth`, but
some knowledge of Logto and of the library reaches further, so a change of provider touches more than
one folder.

**Another OIDC provider** (Auth0, Keycloak, …) — besides the `VITE_OIDC_*` values:

1. `src/features/auth/lib/account-center.ts` builds links to Logto's own account pages (change email,
   password, MFA, passkey), and `src/pages/account/` lists them. Point them at the pages of your
   provider, or remove that section.
2. `src/shared/config/csp.ts` lets the browser talk to the origin of `VITE_OIDC_AUTHORITY` only. A
   provider that exchanges tokens on another origin (Google does) needs that origin added.

**Another method** (your own JWT or session) — also replace `AuthProvider` and `useAuth` in
`src/features/auth/index.ts` and what reads their result: `src/app/bootstrap/AppProviders.tsx`,
`src/app/bootstrap/AuthObserver.tsx`, `src/pages/account/ui/index.tsx` and
`src/widgets/AppShell/ui/HeaderControls.tsx`. `npm run ts:check` lists every place that is left.

## Scripts Overview

- `npm run start:dev`: Starts the development server with Hot Module Replacement.
- `npm run build`: Bundles the application for production.
- `npm run test:prod`: Runs the unit/component tests once (Vitest). End-to-end tests are
  `npm run test:e2e:prod`; `npm run test:all` runs both.
- `npm run check`: Runs all code quality checks in parallel: `tsc`, `biome` (it fails
  rather than fixes — `npm run lint:fix` applies the fixes), `stylelint`, `knip`,
  `steiger`, and the component trio check. This is the gate — never substitute `lint` + `ts:check`.
- `npm run verify:commit` / `verify:push`: exactly what the git hooks run.
- `npm run lint:fsd`: Manually runs FSD layer boundary checks with Steiger.
- `npm run storybook:serve`: Starts the component playground (Storybook) for developing UI components.
- `npm run storybook:build`: Builds the static storybook for deployment.
- `npm run gen`: Generates TypeScript types for GraphQL operations.

## Get Started

Inside LiteStack, `scripts/setup.sh` at the meta root does all of this. On its own —
**everything in Docker**, nothing to install but Docker:

```bash
cp -n .env.example .env && docker compose up -d
```

**From source:**

1. **Install dependencies** (Node >= 26.15.1, npm >= 11.18; the install rules are in
   [QUALITY-GATES.md](./.agents/QUALITY-GATES.md#dependencies))

    ```bash
    npm install
    ```

2. **Setup environment variables**

    ```bash
    cp .env.example .env
    ```

    **Important:** Open `.env` and fill in your OIDC provider details (`VITE_OIDC_AUTHORITY`, `VITE_OIDC_CLIENT_ID`, etc.) or the app will not be able to authenticate users.

3. **GraphQL types** are already generated and committed in `src/generated/` — run `npm run gen` only after the backend schema changes.

4. **Compile the translations** — `src/generated/paraglide` is not in git, and until the first dev run
   or build writes it, `npm run check` and the tests fail with "Cannot find module":

    ```bash
    npx paraglide-js compile --project ./project.inlang --outdir ./src/generated/paraglide
    ```

5. **Run the development server**

    ```bash
    npm run start:dev
    ```

Your app should now be running on the port specified in your `.env` file (default: `http://localhost:3000`).

## Types Generation

Run `npm run gen` after every change to the GraphQL API Schema or after modifying any `*.graphql` files in the `src/graphql` directory. This command is crucial for maintaining type safety between your frontend and backend.

## Testing

This boilerplate includes a complete testing infrastructure for both unit and end-to-end testing.

- **Unit/Component Tests**: Written with **Vitest** and **Testing Library** for testing React components and Zustand stores.
- **E2E Tests**: Run on **Playwright** with pre-configured **Mock Auth** — allows stable test runs without requiring a real OIDC provider.

### Unit Tests
```bash
npm run test:prod
```

### E2E Tests
```bash
# Run in headless mode
npm run test:e2e:prod

# Run with UI
npm run test:e2e:dev
```

### Coverage
```bash
npm run test:cov
```

## Error Monitoring

This application uses **Sentry** for production error tracking (errors only: no performance traces, no session replay). The integration includes automatic source map uploading during the build process via `@sentry/vite-plugin`.

To enable Sentry, configure the following environment variables:
```env
VITE_SENTRY_DSN=your-sentry-dsn
VITE_SENTRY_URL=https://your-glitchtip.example # Build time; without it source maps go to sentry.io
VITE_SENTRY_ORG=your-sentry-org
VITE_SENTRY_PROJECT=your-sentry-project
VITE_SENTRY_AUTH_TOKEN=your-auth-token # Required only at build time
```

*(Note: `VITE_SENTRY_AUTH_TOKEN` is a secret — set it in the build environment, never commit it.)*

## Standalone use

Outside LiteStack this repo stands alone. Inside it does **not** — `frontend/` is a submodule pinned to a commit, so start from the meta-repo.

```bash
npx degit uxname/litefront my-app && cd my-app && npm install && cp .env.example .env && npm run start:dev
```

## License

LiteFront is licensed under the MIT License.

## Contributing

Contributions are welcome! Please feel free to open an issue or submit a pull request with your changes.
