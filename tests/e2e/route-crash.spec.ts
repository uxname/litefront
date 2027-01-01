import { expect, test } from "@playwright/test";

/* A real crash of a page. The playground's "Crash application" button is not one:
   it hands its error straight to GlobalErrorBoundary, while a page that throws is
   caught by the router first and is reported only by `defaultOnCatch`
   (src/router.tsx). */
test("a page that crashes while rendering is reported once", async ({
  page,
}) => {
  const reports: string[] = [];
  page.on("console", (message) => {
    if (message.text().startsWith("react_error_boundary")) {
      reports.push(message.text());
    }
  });
  await page.addInitScript(() =>
    localStorage.setItem("isTestAuthenticated", "true"),
  );
  await page.route("**/graphql**", (route) =>
    route.fulfill({
      json: {
        data: {
          me: {
            __typename: "Profile",
            id: 1,
            roles: ["USER"],
            permissions: [],
            avatarUrl: null,
            // React refuses to render an object as text.
            displayName: { not: "text" },
            bio: null,
            createdAt: "2024-01-01T00:00:00.000Z",
            updatedAt: "2024-01-01T00:00:00.000Z",
          },
        },
      },
    }),
  );

  await page.goto("/account");
  await expect(page.getByText("Something went wrong")).toBeVisible();
  await expect.poll(() => reports.length).toBeGreaterThan(0);
  await page.waitForLoadState("networkidle");
  expect(reports).toHaveLength(1);
});
