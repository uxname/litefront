import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { defineConfig } from "vitest/config";

// Vitest runs in its own config — WITHOUT the TanStack Start plugin — so unit
// and component tests execute in a plain jsdom environment, unaffected by the
// SSR route/server transforms Start applies during dev/build.
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    // E2E (Playwright) lives under tests/e2e and is excluded here; the unit and
    // component tests are co-located (src/**/*.test.*) and picked up by Vitest's
    // defaults.
    exclude: ["tests/e2e", "node_modules", "dist", ".output", ".opencode"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    environment: "jsdom",
    // Node 25+ ships its own global localStorage, which is undefined without
    // --localstorage-file and shadows jsdom's — every storage test then fails.
    execArgv: ["--no-experimental-webstorage"],
    globals: true,
    // The tests expect the example addresses; a checkout whose .env moves the ports
    // (several agents on one machine) must not turn them red.
    env: {
      ...parse(readFileSync(".env.example")),
      // A failed query prints the page: enough to see it, not enough to bury the reason.
      DEBUG_PRINT_LIMIT: "2000",
    },
    // Console output of passing tests hides the one that failed.
    silent: "passed-only",
    // Clear mock call history between tests for isolation. (restoreMocks is
    // intentionally NOT enabled: it would wipe the implementations of the global
    // vi.fn mocks defined once in tests/setup.ts — matchMedia, useAuth, …)
    clearMocks: true,
    setupFiles: ["./tests/setup.ts"],
    coverage: {
      provider: "v8",
      reporter: [["text", { skipFull: true }], "json", "html"],
      // Floors sit just under a real `npm run test:cov` run (2027-01-01:
      // 96.4% lines / 95.3% statements / 91.3% branches / 94% functions). Raise
      // them in the same change whenever coverage rises — never lower one to
      // dodge a finding; add the missing test.
      thresholds: {
        lines: 95,
        functions: 93,
        branches: 90,
        statements: 94,
      },
      exclude: [
        "node_modules/**",
        "src/generated/**",
        "tests/**",
        "**/*.d.ts",
        "**/*.config.*",
        "**/*.stories.*",
        // Entry points and global providers (covered by E2E)
        "src/client.tsx",
        "src/server.ts",
        "src/router.tsx",
        "src/start.ts",
        "src/routes/__root.tsx",
        "src/app/bootstrap/**",
        // Third-party library adapters and configs (no business logic)
        "src/shared/lib/sentry/**",
        "src/shared/config/**",
        "src/features/auth/api/oidc-client.ts",
        // Test-only / SSR-neutral mock providers
        "src/features/auth/ui/MockAuthProvider.tsx",
        "src/features/auth/ui/NeutralAuthProvider.tsx",
      ],
    },
  },
});
