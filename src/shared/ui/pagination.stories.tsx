import type { Meta, StoryFn } from "@storybook/react-vite";
import { Pagination } from "./pagination";

export default { component: Pagination } satisfies Meta<typeof Pagination>;

const link = (page: number, children: React.ReactNode) => (
  <a href={`?page=${page}`}>{children}</a>
);

export const FirstPage: StoryFn = () => (
  <Pagination page={1} pageCount={3} link={link} />
);

export const Middle: StoryFn = () => (
  <Pagination page={7} pageCount={20} link={link} />
);

export const LastPage: StoryFn = () => (
  <Pagination page={20} pageCount={20} link={link} />
);
