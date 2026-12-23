import { expect, test, type Page } from "@playwright/test";
import { expireSignInLinks, makeSignInLink, resetDogs } from "./helpers";

// These tests start signed out, unlike the others.
test.use({ storageState: { cookies: [], origins: [] } });

test.beforeEach(() => {
  resetDogs();
});

const signInButton = (page: Page) => page.getByRole("button", { name: "Sign in" });
const signOutButton = (page: Page) => page.getByRole("button", { name: "Sign out" });

async function signIn(page: Page) {
  await page.goto(await makeSignInLink());
  await signInButton(page).click();
  await expect(page.locator(".dog-card")).toHaveCount(2);
}

test("every page leads to the sign-in page", async ({ page }) => {
  for (const url of ["/", "/dogs/1"]) {
    await page.goto(url);
    await expect(page).toHaveURL("/sign-in");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  }
});

test("asking for a link gives the same answer for any email", async ({ page }) => {
  for (const email of ["sam@example.com", "stranger@example.com"]) {
    await page.goto("/sign-in");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send link" }).click();
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
    await expect(page.locator("#sent-text")).toHaveText(
      `If ${email} can use Pawprint, a sign-in link is on its way. It works for 5 minutes.`,
    );
  }
  await page.getByRole("button", { name: "Use another email" }).click();
  await expect(page.getByLabel("Email")).toHaveValue("");
  await expect(page.getByLabel("Email")).toBeFocused();
});

test("the form refuses something that isn't an email", async ({ page }) => {
  let asked = false;
  page.on("request", (request) => (asked ||= request.url().endsWith("/api/sign-in")));
  await page.goto("/sign-in");
  for (const wrong of ["", "sam"]) {
    await page.getByLabel("Email").fill(wrong);
    await page.getByRole("button", { name: "Send link" }).click();
    await expect(page.locator("input:invalid")).toHaveCount(1);
  }
  expect(asked).toBe(false);
});

test("too many requests and other failures are explained", async ({ page }) => {
  let reply = { status: 429, json: { code: "too_many_requests" } as object };
  await page.route("**/api/sign-in", (route) => route.fulfill(reply));
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("sam@example.com");
  await page.getByRole("button", { name: "Send link" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "Too many links requested. Try again in 15 minutes.",
  );
  reply = { status: 500, json: {} };
  await page.getByRole("button", { name: "Send link" }).click();
  await expect(page.getByRole("alert")).toHaveText("Could not send the link. Try again.");
  await expect(page.getByLabel("Email")).toHaveValue("sam@example.com");
});

test("opening the link doesn't use it up; pressing the button signs in", async ({ page }) => {
  const link = await makeSignInLink();
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "Almost there" })).toBeVisible();
  await page.goto("about:blank");
  await page.goto(link);
  await signInButton(page).click();
  await expect(page).toHaveURL("/");
  await expect(page.locator(".dog-card")).toHaveCount(2);
});

for (const problem of ["used", "expired"]) {
  test(`a link that is ${problem} is explained, with a way to ask for a new one`, async ({
    page,
  }) => {
    const link = await makeSignInLink();
    if (problem === "expired") {
      expireSignInLinks();
    } else {
      await page.goto(link);
      await signInButton(page).click();
      await expect(signOutButton(page)).toBeVisible();
    }
    await page.goto(link);
    await signInButton(page).click();
    await expect(page.getByRole("alert")).toHaveText(
      "This link has expired or was already used. Ask for a new one.",
    );
    await page.getByLabel("Email").fill("sam@example.com");
    await page.getByRole("button", { name: "Send a new link" }).click();
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

    // The new link may be opened in the same tab.
    await page.goto(await makeSignInLink());
    await signInButton(page).click();
    await expect(page.locator(".dog-card")).toHaveCount(2);
  });
}

for (const which of ["home", "dog"]) {
  test(`signing out works from the ${which} page`, async ({ page }) => {
    await signIn(page);
    if (which === "dog") {
      await page.getByRole("link", { name: "Pepper", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Pepper" })).toBeVisible();
    }
    await signOutButton(page).click();
    await expect(page).toHaveURL("/sign-in");
    await page.goto("/");
    await expect(page).toHaveURL("/sign-in");
  });
}

test("a failed sign-out says so", async ({ page }) => {
  await signIn(page);
  await page.route("**/api/auth/sign-out", (route) => route.fulfill({ status: 500 }));
  const dialog = page.waitForEvent("dialog");
  const click = signOutButton(page).click();
  expect((await dialog).message()).toBe("Could not sign out. Try again.");
  await (await dialog).dismiss();
  await click;
  await expect(page).toHaveURL("/");
});

test("an open page leads to the sign-in page once the sign-in has ended", async ({ page }) => {
  await signIn(page);
  await page.context().clearCookies();
  await page.getByRole("button", { name: "Add a dog" }).click();
  await page.getByLabel("Name").fill("Mochi");
  await page.getByLabel("Breed").fill("Shiba Inu");
  await page.getByLabel("Birth date").fill("2022-02-02");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL("/sign-in");
});

test("switching the language keeps the email, and translates everything", async ({ page }) => {
  await page.goto("/sign-in?error=INVALID_TOKEN");
  await page.getByLabel("Email").fill("sam@example.com");
  await page.getByRole("button", { name: "HU" }).click();
  await expect(page.getByRole("heading", { name: "Bejelentkezés" })).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("Ez a link lejárt");
  await expect(page.getByLabel("Email")).toHaveValue("sam@example.com");

  // The email is asked for in the language of the page.
  const request = page.waitForRequest("**/api/sign-in");
  await page.route("**/api/sign-in", (route) => route.fulfill({ status: 204 }));
  await page.getByRole("button", { name: "Új link küldése" }).click();
  expect((await request).postDataJSON()).toEqual({ email: "sam@example.com", language: "hu" });
  await expect(page.locator("#sent-text")).toContainText("sam@example.com");
  await page.getByRole("button", { name: "EN" }).click();
  await expect(page.locator("#sent-text")).toContainText("If sam@example.com can use Pawprint");
});

test.describe("on a phone in Hungarian", () => {
  test.use({ viewport: { width: 390, height: 844 }, locale: "hu-HU" });

  async function expectFits(page: Page) {
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(extra).toBeLessThanOrEqual(0);
    const heights = await page
      .locator("button:visible, input:visible")
      .evaluateAll((all) => all.map((element) => element.getBoundingClientRect().height));
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  }

  test("nothing scrolls sideways, and buttons are at least 44px high", async ({ page }) => {
    await page.route("**/api/sign-in", (route) => route.fulfill({ status: 204 }));
    await page.goto("/sign-in?error=INVALID_TOKEN");
    await expectFits(page);
    await page.getByLabel("Email").fill("someone" + "x".repeat(50) + "@example.com");
    await page.getByRole("button", { name: "Új link küldése" }).click();
    await expect(page.locator("#sent")).toBeVisible();
    await expectFits(page);
    await page.goto(await makeSignInLink());
    await expect(page.locator("#confirm")).toBeVisible();
    await expectFits(page);
  });
});
