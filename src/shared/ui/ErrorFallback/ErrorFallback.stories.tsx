import type { Meta, StoryFn } from "@storybook/react-vite";
import { ErrorFallback } from "./ErrorFallback";

export default { component: ErrorFallback } satisfies Meta<
  typeof ErrorFallback
>;

export const Auth: StoryFn = () => (
  <ErrorFallback error={new Error("401 unauthorized")} />
);

export const Access: StoryFn = () => (
  <ErrorFallback error={new Error("403 forbidden")} />
);

export const AuthConfig: StoryFn = () => (
  <ErrorFallback
    error={new Error("Failed to load oidc-config from discovery endpoint")}
  />
);

export const Network: StoryFn = () => (
  <ErrorFallback error={new Error("Network request failed to fetch")} />
);

export const Server: StoryFn = () => (
  <ErrorFallback error={new Error("Internal Server Error 500")} />
);

export const Unknown: StoryFn = () => (
  <ErrorFallback error={new Error("Something unexpected happened")} />
);
