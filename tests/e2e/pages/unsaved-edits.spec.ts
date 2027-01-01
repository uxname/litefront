import { expect, type Page, test } from "@playwright/test";

/**
 * Leaving the profile form with unsaved edits asks first, whatever the way out,
 * and an answer "stay" leaves everything as it was. One question, never two.
 */
const openDirtyForm = async (page: Page) => {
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
            displayName: "Ada Test",
            bio: null,
            createdAt: "2024-01-01T00:00:00.000Z",
            updatedAt: "2024-01-01T00:00:00.000Z",
          },
        },
      },
    }),
  );
  await page.goto("/account");
  await page.getByLabel("Display name").fill("Edited");
};

/** Answers every dialog and records its text. */
const answer = (page: Page, accept: boolean) => {
  const asked: string[] = [];
  page.on("dialog", (dialog) => {
    asked.push(dialog.message());
    void (accept ? dialog.accept() : dialog.dismiss());
  });
  return asked;
};

const pickRussian = async (page: Page) => {
  await page.getByRole("button", { name: /language/i }).click();
  await page.getByRole("menuitemradio", { name: /Русский/ }).click();
};

const signOut = async (page: Page) => {
  await page.getByRole("button", { name: /ada test.*profile/i }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
};

test("staying on a language switch keeps the language and the edits", async ({
  page,
}) => {
  await openDirtyForm(page);
  const asked = answer(page, false);
  await pickRussian(page);
  await expect.poll(() => asked).toHaveLength(1);
  // Typing redraws the form: this is when half of it used to turn Russian.
  await page.getByLabel("Display name").fill("Edited again");
  await expect(
    page.getByRole("button", { name: "Save changes" }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.cookie)).not.toContain("=ru");
});

test("agreeing to a language switch asks once and switches", async ({
  page,
}) => {
  await openDirtyForm(page);
  const asked = answer(page, true);
  await pickRussian(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  expect(asked).toHaveLength(1);
});

test("signing out asks first", async ({ page }) => {
  await openDirtyForm(page);
  const asked = answer(page, false);
  await signOut(page);
  await expect.poll(() => asked).toHaveLength(1);
  await expect(page.getByLabel("Display name")).toHaveValue("Edited");
});

test("the skip link does not ask: nobody leaves the page", async ({ page }) => {
  await openDirtyForm(page);
  const asked = answer(page, false);
  await page.getByRole("link", { name: "Skip to content" }).press("Enter");
  await expect(page.locator("#content")).toBeFocused();
  expect(asked).toEqual([]);
});
