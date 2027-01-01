import type { Meta, StoryFn } from "@storybook/react-vite";
import { LoadMore } from "./load-more";

export default { component: LoadMore } satisfies Meta<typeof LoadMore>;

export const Idle: StoryFn = () => (
  <LoadMore pending={false} onMore={() => {}} />
);

export const Pending: StoryFn = () => <LoadMore pending onMore={() => {}} />;
