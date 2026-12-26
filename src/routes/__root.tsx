import { useThemeStore } from "@features/theme";
import { m } from "@generated/paraglide/messages";
import { getLocale } from "@generated/paraglide/runtime";
import { env, runtimeConfigScript } from "@shared/config";
import { Toaster } from "@shared/ui/sonner";
import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import React from "react";
import { CrashScreen } from "../app/bootstrap/CrashScreen";
// Global stylesheet (Tailwind v4 + the shadcn/ui tokens). Imported as a URL and linked
// via head() below, so the <link rel="stylesheet"> is emitted in the SSR <head>
// (no flash of unstyled content). (Previously a side-effect import in main.tsx.)
import appCssUrl from "../index.css?url";

const TanStackRouterDevtools = import.meta.env.DEV
  ? React.lazy(() =>
      import("@tanstack/react-router-devtools").then((res) => ({
        default: res.TanStackRouterDevtools,
      })),
    )
  : () => null;

// Blocking inline script: paint the persisted theme BEFORE first paint, so an
// SSR page doesn't flash the light theme for a dark-mode user (FOUC) and doesn't
// mismatch on hydration. Reads the zustand-persist blob ("litefront-theme"):
// "light"/"dark" are painted as is, "system" (the default) and anything unknown
// follow the OS setting. The store + ThemeToggle reconcile data-theme after
// hydration, so React must not manage it here (hence suppressHydrationWarning on
// <html>).
const themeBootstrapScript = `
try {
  var raw = localStorage.getItem('litefront-theme');
  var theme = raw ? JSON.parse(raw).state.theme : 'system';
  if (theme !== 'light' && theme !== 'dark') {
    theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.dataset.theme = theme;
} catch (_) {}
`;

// `--background` of each theme in index.css, for the browser's own toolbar.
const THEME_COLOR = {
  light: "oklch(100% 0 0deg)",
  dark: "oklch(25.33% 0.016 252.42deg)",
};

const RootDocument: React.FC = () => {
  const isDevelopment = import.meta.env.MODE === "development";
  // Toasts live in shared/ui, which may not import a feature store, so the
  // theme is read one floor up and handed down. Before rehydration this is the
  // default "system" on both server and client — harmless, since no toast can
  // exist that early.
  const theme = useThemeStore((s) => s.theme);
  // The request's CSP nonce (router.tsx). The browser hides a nonce attribute
  // once parsed, so hydration would always see it differ — hence
  // suppressHydrationWarning on both scripts.
  const nonce = useRouter().options.ssr?.nonce;

  return (
    // `data-theme` is intentionally NOT a JSX prop: it's owned entirely by the
    // pre-paint inline script below (and the zustand theme store after hydration).
    // Setting it in JSX would make React reconcile it on hydration and clobber the
    // persisted choice. `suppressHydrationWarning` covers the script-set attribute.
    <html lang={getLocale()} suppressHydrationWarning>
      <head>
        {/* Runtime config: the bundle carries no environment values any
            more, so this script must run before any application module — and
            it does, because those all load from the end of <body>. It is not
            the first tag in the rendered <head>: React hoists what
            <HeadContent /> emits (title, meta, stylesheet, modulepreload)
            above it, and none of that executes application code. Same string
            on both sides — the client rebuilds it from the object this script
            itself defined — so hydration matches. */}
        <script
          nonce={nonce}
          suppressHydrationWarning
          // biome-ignore lint/security/noDangerouslySetInnerHtml: server-built config payload, `<` escaped in shared/config
          dangerouslySetInnerHTML={{ __html: runtimeConfigScript }}
        />
        <script
          nonce={nonce}
          suppressHydrationWarning
          // biome-ignore lint/security/noDangerouslySetInnerHtml: trusted static FOUC-prevention script
          dangerouslySetInnerHTML={{ __html: themeBootstrapScript }}
        />
        <HeadContent />
        {(["light", "dark"] as const)
          .filter((name) => theme === "system" || theme === name)
          .map((name) => (
            <meta
              key={name}
              name="theme-color"
              content={THEME_COLOR[name]}
              media={
                theme === "system"
                  ? `(prefers-color-scheme: ${name})`
                  : undefined
              }
            />
          ))}
      </head>
      <body>
        <Outlet />
        <Toaster closeButton theme={theme} />
        <Scripts />
        {isDevelopment && (
          <React.Suspense fallback={null}>
            <TanStackRouterDevtools />
          </React.Suspense>
        )}
      </body>
    </html>
  );
};

export const Route = createRootRoute({
  component: RootDocument,
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    const routerState = useRouterState();

    return (
      <CrashScreen
        error={error}
        pathname={routerState.location.pathname}
        onRetry={() => {
          reset();
          router.invalidate();
        }}
      />
    );
  },
  head: ({ matches }) => ({
    links: [{ rel: "stylesheet", href: appCssUrl }],
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        // No route under the root matched: the 404 page, which has no head().
        title: matches.length === 1 ? m.meta_not_found_title() : m.app_name(),
      },
      {
        name: "description",
        content: m.app_description(),
      },
      {
        property: "og:type",
        content: "website",
      },
      {
        property: "og:site_name",
        content: m.app_name(),
      },
      // Link previews need an absolute address, so none without a base URL.
      ...(env.VITE_BASE_URL
        ? [
            {
              property: "og:image",
              content: `${env.VITE_BASE_URL}/pwa-512x512.png`,
            },
          ]
        : []),
    ],
  }),
});
