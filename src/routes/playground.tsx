import { m } from "@generated/paraglide/messages";
import { PlaygroundPage } from "@pages/playground";
import { createFileRoute } from "@tanstack/react-router";

// A developer page: reachable by URL only, not linked from the header.
export const Route = createFileRoute("/playground")({
  component: PlaygroundPage,
  head: () => ({
    meta: [
      { title: m.meta_playground_title() },
      { name: "description", content: m.meta_playground_description() },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});
