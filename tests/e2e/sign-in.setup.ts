import { expect, test as setup } from "@playwright/test";
import { makeSignInLink } from "./helpers";
import { signedInPath } from "./test-database";

setup("sign in", async ({ page }) => {
  await page.goto(await makeSignInLink());
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.context().storageState({ path: signedInPath });
});
