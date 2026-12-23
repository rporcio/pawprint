import { expect, test, type Page } from "@playwright/test";
import { biscuit, countDogs, resetDogs } from "./helpers";

test.beforeEach(async ({ page }) => {
  resetDogs();
  // Fix the browser's clock, so the expected ages don't change over time.
  await page.clock.setFixedTime(new Date(2024, 5, 15, 12));
});

const switchTo = (page: Page, language: "EN" | "HU") =>
  page.locator(".languages button", { hasText: language }).click();

async function expectLanguage(page: Page, language: "en" | "hu") {
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expect(page.locator('.languages button[aria-pressed="true"]')).toHaveText(
    language.toUpperCase(),
  );
}

async function expectNoSidewaysScroll(page: Page) {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra).toBeLessThanOrEqual(0);
}

test.describe("in a Hungarian browser", () => {
  test.use({ locale: "hu-HU" });

  test("the home page is in Hungarian", async ({ page }) => {
    await page.goto("/");
    await expectLanguage(page, "hu");
    const card = page.locator(".dog-card").first();
    await expect(card).toContainText("Beagle · született: 2019-04-12 (5 év, 2 hónap)");
    await expect(card).toContainText(biscuit.description); // as entered
    await expect(card.getByRole("img", { name: "Még nincs fotó" })).toBeVisible();
    await expect(card.getByRole("button", { name: "Törlés" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Nyelv" })).toBeVisible();

    await page.getByRole("button", { name: "Új kutya" }).click();
    const form = page.locator("#add-form");
    await expect(form.getByRole("heading")).toHaveText("Új kutya");
    await expect(form.locator("label span")).toHaveText([
      "Név",
      "Fajta",
      "Születési dátum",
      "Leírás",
    ]);
    await expect(form.getByRole("button")).toHaveText(["Mentés", "Mégse"]);
  });

  test("the dog page is in Hungarian", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Pepper", exact: true }).click();
    await expectLanguage(page, "hu");
    await expect(page.locator("dt")).toHaveText(["Fajta", "Születési dátum", "Leírás"]);
    await expect(page.locator("dd").nth(1)).toHaveText("2021-09-30 (2 év, 8 hónap)");
    await expect(page.getByRole("link", { name: "Vissza a kutyákhoz" })).toBeVisible();
    await page.getByRole("button", { name: "Szerkesztés" }).click();
    await expect(page.locator("#edit-form h2")).toHaveText("Kutya szerkesztése");
  });

  test("the delete question is in Hungarian", async ({ page }) => {
    await page.goto("/");
    page.once("dialog", async (dialog) => {
      expect(dialog.message()).toBe("Törlöd ezt a kutyát: Biscuit?");
      await dialog.accept();
    });
    await page.getByRole("button", { name: "Törlés" }).first().click();
    await expect(page.locator(".dog-card")).toHaveCount(1);
    expect(countDogs()).toBe(1);
  });

  test("empty and 'not found' messages are in Hungarian", async ({ page }) => {
    resetDogs([]);
    await page.goto("/");
    await expect(page.locator(".message")).toHaveText("Még nincs kutya. Új kutya");
    await page.goto("/dogs/999999");
    await expect(page.locator("#dog")).toHaveText("A kutya nem található");
    await expect(page).toHaveTitle("A kutya nem található – Pawprint");
    await switchTo(page, "EN");
    await expect(page.locator("#dog")).toHaveText("Dog not found");
    await expect(page).toHaveTitle("Dog not found – Pawprint");
  });

  test("loading and failure messages are in Hungarian", async ({ page }) => {
    for (const [url, failure] of [
      ["/", "Nem sikerült betölteni a kutyákat."],
      ["/dogs/1", "Nem sikerült betölteni a kutyát."],
    ]) {
      // Hold back the server's answer until "Betöltés…" has been checked.
      let answer = () => {};
      const mayAnswer = new Promise<void>((resolve) => (answer = resolve));
      await page.route("**/api/dogs**", async (route) => {
        await mayAnswer;
        await route.fulfill({ status: 500, json: {} });
      });
      await page.goto(url);
      await expect(page.locator(".message")).toHaveText("Betöltés…");
      answer();
      await expect(page.locator(".error.message")).toHaveText(failure);
      await page.unroute("**/api/dogs**");
    }
  });

  test("failed saving and deleting are explained in Hungarian", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".dog-card")).toHaveCount(2);
    let status = 500;
    await page.route("**/api/dogs/*", (route) => route.fulfill({ status, json: {} }));
    page.on("dialog", (dialog) => dialog.accept());
    const card = page.locator(".dog-card").first();
    await card.getByRole("button").click();
    await expect(card.locator(".error")).toHaveText("Nem sikerült törölni a kutyát.");
    status = 404;
    await card.getByRole("button").click();
    await expect(card.locator(".error")).toContainText("Ez a kutya már nem létezik");
    await page.unroute("**/api/dogs/*");

    await page.goto("/");
    await page.getByRole("link", { name: "Pepper", exact: true }).click();
    await page.getByRole("button", { name: "Szerkesztés" }).click();
    // A failure without a code we know gets the general message.
    await page.route("**/api/dogs/*", (route) =>
      route.fulfill({ status: 500, json: { code: "toString" } }),
    );
    await page.getByRole("button", { name: "Mentés" }).click();
    await expect(page.locator("#form-error")).toHaveText("Nem sikerült menteni a kutyát.");
  });

  test("nothing scrolls sideways on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.locator(".dog-card")).toHaveCount(2);
    await expectNoSidewaysScroll(page);
    await page.getByRole("button", { name: "Új kutya" }).click();
    await expectNoSidewaysScroll(page);
    await page.getByRole("link", { name: "Pepper", exact: true }).click();
    await expect(page.locator(".details")).toBeVisible();
    await expectNoSidewaysScroll(page);
    await page.getByRole("button", { name: "Szerkesztés" }).click();
    await expect(page.locator("#edit-form")).toBeVisible();
    await expectNoSidewaysScroll(page);
  });
});

test.describe("in any other browser", () => {
  test.use({ locale: "de-DE" });

  test("the app is in English", async ({ page }) => {
    await page.goto("/");
    await expectLanguage(page, "en");
    await expect(page.getByRole("button", { name: "Add a dog" })).toBeVisible();
  });
});

test.describe("switching", () => {
  test("keeps what was typed when adding, and translates the server's error", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Add a dog" }).click();
    await page.getByLabel("Name").fill("Mochi");
    await page.getByLabel("Breed").fill("Shiba Inu");
    await page.getByLabel("Birth date").fill("2999-01-01");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.locator("#form-error")).toHaveText("Birth date can't be in the future");

    await switchTo(page, "HU");
    await expectLanguage(page, "hu");
    await expect(page.locator("#form-error")).toHaveText("A születési dátum nem lehet jövőbeli");
    await expect(page.getByLabel("Név")).toHaveValue("Mochi");
    await expect(page.getByLabel("Fajta")).toHaveValue("Shiba Inu");
    await expect(page.getByLabel("Születési dátum")).toHaveValue("2999-01-01");
    await expect(page.locator(".dog-card").first()).toContainText("született: 2019-04-12");

    // An error that has gone must not come back with the next switch.
    await page.getByRole("button", { name: "Mégse" }).click();
    await page.getByRole("button", { name: "Új kutya" }).click();
    await switchTo(page, "EN");
    await expect(page.locator("#form-error")).toBeEmpty();
  });

  test("keeps what was typed when editing", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Pepper", exact: true }).click();
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel("Name").fill("Peppa");
    await switchTo(page, "HU");
    await expect(page.getByLabel("Név")).toHaveValue("Peppa");
    // The details behind the form changed language too.
    await page.getByRole("button", { name: "Mégse" }).click();
    await expect(page.locator("dt").first()).toHaveText("Fajta");
    await expect(page.getByRole("heading", { name: "Pepper" })).toBeVisible();
  });

  test("is remembered after a reload and on the other page", async ({ page }) => {
    await page.goto("/");
    await switchTo(page, "HU");
    await page.reload();
    await expectLanguage(page, "hu");
    await page.getByRole("link", { name: "Pepper", exact: true }).click();
    await expect(page.getByRole("button", { name: "Szerkesztés" })).toBeVisible();
    await switchTo(page, "EN");
    await page.getByRole("link", { name: "Back to all dogs" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expectLanguage(page, "en");
  });

  test("updates a page brought back by the browser's Back button", async ({ page }) => {
    await page.goto("/");
    await expectLanguage(page, "en");
    // Browsers may bring back the page as it was, which only sends "pageshow".
    // Playwright's browser reloads instead, so imitate it.
    await page.evaluate(() => {
      localStorage.setItem("pawprint-language", "hu");
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });
    await expectLanguage(page, "hu");
    await expect(page.getByRole("button", { name: "Új kutya" })).toBeVisible();
  });
});
