import { expect, test } from "@playwright/test";
import { stubPeople } from "./people-server";

/**
 * Nothing may stick out sideways. 320 px is a small phone, and a 1280 px screen
 * zoomed to 400% (WCAG 1.4.10); `text` is the reader's own font size in percent.
 * Russian too: its words are longer.
 */
const VIEWS = [
  { width: 320, text: 100 },
  { width: 320, text: 200 },
  { width: 390, text: 200 },
  { width: 1280, text: 200 },
];
// What says that the page itself is drawn, not its loader.
const ROUTES = [
  { path: "/", ready: "main h1" },
  { path: "/account", ready: "#displayName" },
  { path: "/playground", ready: "main h1" },
  { path: "/people", ready: "main li h2" },
  { path: "/non-existent-page", ready: "main h1" },
];

for (const locale of ["en", "ru"]) {
  for (const { path, ready } of ROUTES) {
    test(`${path} fits narrow screens and enlarged text (${locale})`, async ({
      page,
      context,
    }) => {
      // Sizes have transitions: without them a change is measured at its end.
      await page.emulateMedia({ reducedMotion: "reduce" });
      await context.addCookies([
        {
          name: "PARAGLIDE_LOCALE",
          value: locale,
          domain: "localhost",
          path: "/",
        },
      ]);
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
                roles: ["USER", "ADMIN"],
                permissions: [],
                avatarUrl: null,
                displayName: "Ada Test",
                bio: null,
                createdAt: "2024-01-01T00:00:00.000Z",
                updatedAt: "2024-01-01T00:00:00.000Z",
              },
            },
          },
        }),
      );
      // The lists, with their long names: these two need a server's answers.
      if (path === "/people" || path === "/playground") await stubPeople(page);
      await page.goto(path);
      await expect(page.locator(ready).first()).toBeVisible();
      await expect(page.locator("header [data-slot=avatar]")).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("lang", locale);

      for (const { width, text } of VIEWS) {
        await page.setViewportSize({ width, height: 700 });
        // Every box, not only the page's width: what sticks out on the left, or
        // out of a card, does not make the page wider.
        const outside = await page.evaluate(async (percent) => {
          // Reduced motion still leaves 0.01ms transitions on every element, and
          // they chain: under load 100 ms can end with the new text size and the
          // old spacing. No transitions at all while measuring.
          document.documentElement.dataset.themeSwitching = "";
          document.documentElement.style.fontSize = `${percent}%`;
          await new Promise((done) => setTimeout(done, 100));
          return [...document.querySelectorAll("header *, main *, footer *")]
            .filter((el) => !el.closest(".sr-only, [aria-hidden=true]"))
            .filter((el) => {
              const box = el.getBoundingClientRect();
              if (box.width === 0) return false;
              const card = el
                .closest("[data-slot=card]")
                ?.getBoundingClientRect();
              return (
                box.left < (card?.left ?? 0) - 1 ||
                box.right > (card?.right ?? innerWidth) + 1
              );
            })
            .map((el) => `${el.tagName} ${el.textContent?.slice(0, 30)}`);
        }, text);
        const view = `${width} px, text ${text}%`;
        expect(outside, view).toEqual([]);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          view,
        ).toBe(width);
      }
    });
  }
}
