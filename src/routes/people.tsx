import { m } from "@generated/paraglide/messages";
import { PeoplePage, parsePeopleSearch } from "@pages/people";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/people")({
  // Auth is browser-only (OIDC + window); never render this on the server.
  ssr: false,
  validateSearch: parsePeopleSearch,
  head: () => ({
    meta: [
      { title: m.meta_people_title() },
      { name: "description", content: m.meta_people_description() },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: () => <PeoplePage search={Route.useSearch()} />,
});
