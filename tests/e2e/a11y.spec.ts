import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { stubPeople } from "./people-server";

/**
 * Serious and critical axe violations of what the page shows now, against
 * WCAG 2.0 to 2.2 level A and AA. axe leaves its target-size rule (WCAG 2.2,
 * 2.5.8) off by default, so it is switched on here.
 */
const blockingViolations = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .options({ rules: { "target-size": { enabled: true } } })
    .analyze();
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({
      rule: v.id,
      help: v.help,
      nodes: v.nodes.map((n) => `${n.target.join(" ")}: ${n.failureSummary}`),
    }));
};

/**
 * Automated accessibility pass: every route, in both themes, must have no
 * serious or critical axe violation (missing names, broken roles, contrast).
 * It catches the class of bug a screenshot cannot show — and contrast in the
 * dark theme, which is where a hand-picked colour usually breaks.
 */
const ROUTES = [
  { path: "/", name: "home" },
  { path: "/account", name: "account" },
  { path: "/playground", name: "playground" },
  { path: "/people", name: "people" },
  { path: "/non-existent-page", name: "404" },
];

for (const theme of ["light", "dark"] as const) {
  for (const route of ROUTES) {
    test(`${route.name} has no serious a11y violations (${theme})`, async ({
      page,
    }) => {
      // Entrance animations fade content in; axe would measure contrast
      // mid-fade. index.css cuts every animation under reduced motion.
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript((t) => {
        // Mock auth (VITE_MOCK_AUTH build) so /account renders its content.
        localStorage.setItem("isTestAuthenticated", "true");
        localStorage.setItem(
          "litefront-theme",
          JSON.stringify({ state: { theme: t }, version: 1 }),
        );
      }, theme);
      if (route.name === "people") await stubPeople(page);
      await page.goto(route.path);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

      expect(await blockingViolations(page)).toEqual([]);
    });
  }
}

// The crash screen replaces the whole document, <html> included: React drops the
// language and the title with it.
test("the crash screen keeps the language and a title", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/playground");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /crash application/i }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page).toHaveTitle("Something went wrong | LiteFront");
  expect(await blockingViolations(page)).toEqual([]);
});
