import { expect, test } from "@playwright/test";

test("the counter increments on click", async ({ page }) => {
  await page.goto("/playground");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("0", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /increment/i }).click();
  await expect(page.getByText("1", { exact: true })).toBeVisible();
});
