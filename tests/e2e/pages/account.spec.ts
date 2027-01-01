import { expect, type Page, test } from "@playwright/test";

const meProfile = {
  __typename: "Profile",
  id: 1,
  roles: ["USER"],
  permissions: [],
  avatarUrl: null,
  displayName: "Ada Test",
  bio: null,
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-01T00:00:00.000Z",
};

/** Stub the GraphQL endpoint so the page is hermetic (no live backend needed). */
const stubGraphQL = (page: Page) =>
  // `**/graphql**` (not `**/graphql`) so it also matches urql's GET queries,
  // which carry the operation in the query string (`/graphql?query=...`).
  page.route("**/graphql**", async (route) => {
    const request = route.request();
    const body = `${request.url()} ${request.postData() ?? ""}`;
    if (body.includes("UpdateProfile")) {
      return route.fulfill({
        json: {
          data: {
            updateProfile: {
              __typename: "Profile",
              id: 1,
              avatarUrl: null,
              displayName: "Ada Updated",
              bio: null,
              updatedAt: "2024-01-02T00:00:00.000Z",
            },
          },
        },
      });
    }
    return route.fulfill({ json: { data: { me: meProfile } } });
  });

const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

const authenticate = (page: Page) =>
  page.addInitScript(() => {
    localStorage.setItem("isTestAuthenticated", "true");
  });

test.describe("Account/Profile Page", () => {
  test("redirects unauthenticated users to home", async ({ page }) => {
    await page.goto("/account");
    await expect(page).toHaveURL("/");
  });

  test("signs a guest in and out in mock mode", async ({ page }) => {
    await page.goto("/");
    const signIn = page.getByRole("button", { name: "Sign in" });
    await page.waitForLoadState("networkidle");
    await signIn.click();

    await page.getByRole("button", { name: /Test User/ }).click();
    await page.getByRole("menuitem", { name: /log ?out|sign out/i }).click();
    await expect(signIn).toBeVisible();
  });

  test("renders the profile with backend data", async ({ page }) => {
    await authenticate(page);
    await stubGraphQL(page);

    await page.goto("/account");

    await expect(page).toHaveURL("/account");
    await expect(
      page.getByRole("heading", { name: "Profile", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Ada Test").first()).toBeVisible();
    await expect(page.getByText("User").first()).toBeVisible();
    // A real link out to the identity provider, not a button.
    await expect(
      page.getByRole("link", { name: /change password/i }),
    ).toBeVisible();
  });

  test("offers a new sign-in when the backend refuses the token", async ({
    page,
  }) => {
    await authenticate(page);
    await page.route("**/graphql**", (route) =>
      route.fulfill({
        json: {
          data: null,
          errors: [{ message: "no", extensions: { code: "UNAUTHENTICATED" } }],
        },
      }),
    );

    await page.goto("/account");

    const alert = page.getByRole("alert");
    await expect(alert).toContainText(/session has expired/i);
    await expect(alert.getByRole("button", { name: /sign in/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /try again/i })).toHaveCount(
      0,
    );
  });

  test("tells a blocked user and lets them sign out", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() =>
      localStorage.setItem("isTestAuthenticated", "true"),
    );
    await page.route("**/graphql**", (route) =>
      route.fulfill({
        json: {
          data: null,
          errors: [{ message: "no", extensions: { code: "ACCOUNT_BLOCKED" } }],
        },
      }),
    );

    await page.goto("/account");

    await expect(
      page.getByRole("heading", { name: "Your account is blocked" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("removes the photo after asking", async ({ page }) => {
    await authenticate(page);
    let removed = false;
    const profile = () => ({
      ...meProfile,
      avatarUrl: removed ? null : PIXEL,
    });
    await page.route("**/graphql**", (route) => {
      const request = route.request();
      if (!`${request.postData()}`.includes("RemoveAvatar")) {
        return route.fulfill({ json: { data: { me: profile() } } });
      }
      removed = true;
      return route.fulfill({ json: { data: { removeAvatar: profile() } } });
    });
    await page.goto("/account");
    const headerPhoto = page.locator("header [data-slot=avatar-image]");
    await expect(headerPhoto).toBeVisible();
    await page.getByLabel("Bio").fill("Draft");

    const trigger = page.getByRole("button", { name: "Remove photo" });
    await trigger.click();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await trigger.click();
    await page.getByRole("button", { name: "Remove", exact: true }).click();

    await expect(page.getByText("Photo removed")).toBeVisible();
    await expect(trigger).toHaveCount(0);
    await expect(headerPhoto).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Upload image" }),
    ).toBeFocused();
    await expect(page.getByLabel("Bio")).toHaveValue("Draft");
  });

  test("ignores a success flag that names nothing", async ({ page }) => {
    await authenticate(page);
    await stubGraphQL(page);
    // The router reads it as an object, not as the flag's text.
    const response = await page.goto("/account?show_success=%7B%7D");
    // The server answers with the address it understood: without the flag.
    expect(new URL(response?.url() ?? "").search).toBe("");
    await expect(page.getByLabel("Display name")).toBeVisible();
    await expect(page.getByText("Your account was updated")).toHaveCount(0);
  });

  test("saves profile changes", async ({ page }) => {
    await authenticate(page);
    await stubGraphQL(page);

    await page.goto("/account");

    const nameInput = page.getByLabel("Display name");
    await nameInput.fill("Ada Updated");
    await page.getByRole("button", { name: "Save changes" }).click();

    await expect(page.getByText("Profile saved")).toBeVisible();
  });
});
