import { expect, test } from "@playwright/test";
import { stubPeople } from "../people-server";

const name = (page: import("@playwright/test").Page, text: string) =>
  page.getByRole("heading", { level: 2, name: text, exact: true });

test.describe("People", () => {
  test("is found in the menu, searched, paged, and a person blocked and unblocked", async ({
    page,
  }) => {
    await stubPeople(page);
    await page.goto("/");
    await page.getByRole("button", { name: /Ada Lovelace/ }).click();
    await page.getByRole("menuitem", { name: "People" }).click();
    await expect(page).toHaveURL("/people");
    await expect(page.getByText("Found: 45. Page 1 of 3.")).toBeVisible();

    await page.getByRole("link", { name: "Page 3" }).click();
    await expect(page).toHaveURL("/people?page=3");
    await expect(name(page, "Ada Lovelace")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Found: 45. Page 3 of 3.")).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL("/people");

    await page.getByRole("searchbox").fill("turing");
    await expect(page).toHaveURL("/people?q=turing");
    await expect(page.getByText("Found: 1. Page 1 of 1.")).toBeVisible();

    const actions = page.getByRole("button", {
      name: "Actions for Alan Turing",
    });
    // By keyboard: open, go to Block, cancel, and the focus comes back.
    await actions.press("Enter");
    await page.getByRole("menuitem", { name: "Block" }).press("Enter");
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(actions).toBeFocused();

    await actions.click();
    await page.getByRole("menuitem", { name: "Block" }).click();
    await page.getByRole("button", { name: "Block", exact: true }).click();
    await expect(page.getByText("Alan Turing is blocked")).toBeVisible();
    await expect(page.getByText("Blocked", { exact: true })).toBeVisible();
    await expect(actions).toBeFocused();

    await actions.click();
    await page.getByRole("menuitem", { name: "Unblock" }).click();
    await expect(page.getByText("Blocked", { exact: true })).toHaveCount(0);
  });

  test("drops a person from a role filter as soon as the role is gone", async ({
    page,
  }) => {
    await stubPeople(page);
    await page.goto("/people?role=ADMIN");
    const long = name(
      page,
      "A very long display name that has to be cut off on a narrow screen",
    );
    await expect(long).toBeVisible();
    await page.getByRole("button", { name: /Actions for A very long/ }).click();
    await page.getByRole("menuitemcheckbox", { name: "Admin" }).click();
    await expect(long).toHaveCount(0);
    await expect(page.getByText("Found: 1. Page 1 of 1.")).toBeVisible();
  });

  test("ignores what makes no sense in a typed address", async ({ page }) => {
    await stubPeople(page);
    for (const query of [
      "role=ROOT",
      "page=abc",
      "page=0",
      "page=-2",
      "page=1.5",
      "sort=toString",
      "q=%7B%22a%22%3A1%7D",
    ]) {
      await page.goto(`/people?${query}`);
      await expect(
        page.getByText("Found: 45. Page 1 of 3."),
        query,
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Sort: Newest first" }),
        query,
      ).toBeVisible();
    }
  });

  test("is not there for a person without the permission", async ({ page }) => {
    const asked = await stubPeople(page, []);
    await page.goto("/people");
    await expect(page.getByRole("alert")).toContainText("Access denied");
    await page.getByRole("button", { name: /Ada Lovelace/ }).click();
    await expect(page.getByRole("menuitem", { name: "Profile" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "People" })).toHaveCount(0);
    expect(asked).not.toContain("PeoplePage");
  });

  test("loads more people under the ones shown", async ({ page }) => {
    await stubPeople(page);
    await page.goto("/playground");
    await expect(page.getByText("Shown: 20")).toBeVisible();
    await page.getByRole("button", { name: "Load more" }).click();
    await expect(page.getByText("Shown: 40")).toBeVisible();
    await page.getByRole("button", { name: "Load more" }).click();
    await expect(page.getByText("Shown: 45")).toBeVisible();
    await expect(page.getByRole("button", { name: "Load more" })).toHaveCount(
      0,
    );
  });
});
