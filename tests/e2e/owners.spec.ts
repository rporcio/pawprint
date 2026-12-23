import { expect, test } from "@playwright/test";
import { alex, makeSignInLink, resetDogs } from "./helpers";

// Sam's dogs are Biscuit and Pepper; Alex starts with none.
test.beforeEach(() => {
  resetDogs();
});

test("two people see different lists, and can't open each other's dogs", async ({
  page: samPage,
  browser,
  baseURL,
}) => {
  // A second browser, with its own cookies, for Alex.
  const alexBrowser = await browser.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const alexPage = await alexBrowser.newPage();
    await alexPage.goto(await makeSignInLink(alex));
    await alexPage.getByRole("button", { name: "Sign in" }).click();
    await expect(alexPage.locator("#dogs")).toContainText("No dogs yet.");

    await alexPage.getByRole("button", { name: "Add a dog" }).click();
    await alexPage.getByLabel("Name").fill("Mochi");
    await alexPage.getByLabel("Breed").fill("Shiba Inu");
    await alexPage.getByLabel("Birth date").fill("2023-06-01");
    await alexPage.getByRole("button", { name: "Save" }).click();
    await expect(alexPage.locator(".dog-card")).toHaveCount(1);
    await expect(alexPage.getByRole("link", { name: "Mochi", exact: true })).toBeVisible();

    await samPage.goto("/");
    await expect(samPage.locator(".dog-card")).toHaveCount(2);
    await expect(samPage.getByRole("link", { name: "Biscuit", exact: true })).toBeVisible();
    await expect(samPage.getByRole("link", { name: "Pepper", exact: true })).toBeVisible();

    // Each opens their own dog, then the other tries the same address.
    for (const [owner, name, other] of [
      [samPage, "Pepper", alexPage],
      [alexPage, "Mochi", samPage],
    ] as const) {
      await owner.goto("/");
      await owner.getByRole("link", { name, exact: true }).click();
      await expect(owner.getByRole("heading", { name })).toBeVisible();
      await other.goto(owner.url());
      await expect(other.locator("#dog")).toHaveText("Dog not found");
    }
  } finally {
    await alexBrowser.close();
  }
});
