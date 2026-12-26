import { expect, test } from "@playwright/test";

test.describe("Home Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("loads successfully", async ({ page }) => {
    await expect(page).toHaveTitle(/LiteFront/i);
    await expect(
      page.getByRole("heading", { level: 1, name: "LiteFront" }),
    ).toBeVisible();
  });

  test("leads to the profile", async ({ page }) => {
    await expect(
      page.getByRole("link", { name: /open your profile/i }),
    ).toHaveAttribute("href", "/account");
    await expect(page.getByRole("heading", { level: 2 })).toHaveCount(3);
  });
});
