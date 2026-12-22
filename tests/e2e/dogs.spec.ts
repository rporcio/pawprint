import { expect, test } from "@playwright/test";
import { biscuit, countDogs, pepper, resetDogs } from "./helpers";

// Every test starts with the same two fake dogs: Biscuit and Pepper.
test.beforeEach(() => {
  resetDogs();
});

// The list item on the home page that belongs to the dog with this name.
const dogItem = (page: import("@playwright/test").Page, name: string) =>
  page.locator("#dogs li").filter({ has: page.getByRole("link", { name, exact: true }) });

test.describe("home page", () => {
  test("lists the dogs with their breed and birth date", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#dogs li")).toHaveCount(2);
    await expect(dogItem(page, "Biscuit")).toContainText("Beagle · born 2019-04-12");
    await expect(dogItem(page, "Biscuit")).toContainText(biscuit.description);
    await expect(dogItem(page, "Pepper")).toContainText("Border Collie · born 2021-09-30");
  });

  test("shows 'No dogs yet' with a link that opens the form when there are no dogs", async ({
    page,
  }) => {
    resetDogs([]);
    await page.goto("/");
    await expect(page.locator("#dogs")).toContainText("No dogs yet.");
    await expect(page.locator("#add-form")).toBeHidden();
    await page.locator("#dogs").getByRole("link", { name: "Add a dog" }).click();
    await expect(page.locator("#add-form")).toBeVisible();
  });
});

test.describe("adding a dog", () => {
  test("saves a filled-in dog and shows it in the list", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Add a dog" }).click();
    await page.getByLabel("Name").fill("Mochi");
    await page.getByLabel("Breed").fill("Shiba Inu");
    await page.getByLabel("Birth date").fill("2023-06-01");
    await page.getByLabel("Description").fill("Very dramatic about baths.");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.locator("#add-form")).toBeHidden();
    await expect(dogItem(page, "Mochi")).toContainText("Shiba Inu · born 2023-06-01");
    await expect(page.locator("#dogs li")).toHaveCount(3);
    expect(countDogs()).toBe(3);
  });

  test("shows an error and saves nothing for a birth date in the future", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Add a dog" }).click();
    await page.getByLabel("Name").fill("Mochi");
    await page.getByLabel("Breed").fill("Shiba Inu");
    await page.getByLabel("Birth date").fill("2999-01-01");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.locator("#form-error")).toHaveText("Birth date can't be in the future");
    await expect(page.locator("#add-form")).toBeVisible();
    expect(countDogs()).toBe(2);
  });

  for (const missing of ["Breed", "Birth date"]) {
    test(`won't submit without a ${missing.toLowerCase()}`, async ({ page }) => {
      await page.goto("/");
      await page.getByRole("button", { name: "Add a dog" }).click();
      await page.getByLabel("Name").fill("Mochi");
      if (missing !== "Breed") await page.getByLabel("Breed").fill("Shiba Inu");
      if (missing !== "Birth date") await page.getByLabel("Birth date").fill("2023-06-01");
      await page.getByRole("button", { name: "Save" }).click();

      // The browser refuses to send the form and marks the empty field.
      await expect(page.locator("#add-form")).toBeVisible();
      await expect(page.getByLabel(missing)).toHaveJSProperty("validity.valid", false);
      expect(countDogs()).toBe(2);

      // Even after a reload, no new dog exists.
      await page.reload();
      await expect(page.locator("#dogs li")).toHaveCount(2);
      await expect(dogItem(page, "Mochi")).toHaveCount(0);
    });
  }
});

test.describe("age", () => {
  // Fix the browser's clock, so the expected ages don't change over time.
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date(2024, 5, 15, 12));
  });

  test("is shown for each dog in the list", async ({ page }) => {
    await page.goto("/");
    await expect(dogItem(page, "Biscuit")).toContainText("born 2019-04-12 (5 years, 2 months)");
    await expect(dogItem(page, "Pepper")).toContainText("born 2021-09-30 (2 years, 8 months)");
  });

  test("is shown next to the birth date on the dog's page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Pepper", exact: true }).click();
    await expect(page.locator("#dog dl")).toContainText("2021-09-30 (2 years, 8 months)");
  });
});

test.describe("deleting a dog", () => {
  test("removes the dog after the confirm dialog is accepted", async ({ page }) => {
    await page.goto("/");
    page.once("dialog", async (dialog) => {
      expect(dialog.message()).toBe("Delete Biscuit?");
      await dialog.accept();
    });
    await dogItem(page, "Biscuit").getByRole("button", { name: "Delete" }).click();

    await expect(dogItem(page, "Biscuit")).toHaveCount(0);
    await expect(dogItem(page, "Pepper")).toBeVisible();
    expect(countDogs()).toBe(1);
  });

  test("keeps the dog when the confirm dialog is cancelled", async ({ page }) => {
    await page.goto("/");
    page.once("dialog", (dialog) => dialog.dismiss());
    await dogItem(page, "Biscuit").getByRole("button", { name: "Delete" }).click();

    await expect(dogItem(page, "Biscuit")).toBeVisible();
    expect(countDogs()).toBe(2);
  });
});

test.describe("dog page", () => {
  test("opens from the list and shows the dog's details", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Pepper", exact: true }).click();

    await expect(page).toHaveURL(/\/dogs\/\d+$/);
    await expect(page).toHaveTitle("Pepper – Pawprint");
    await expect(page.getByRole("heading", { name: "Pepper" })).toBeVisible();
    const details = page.locator("#dog dl");
    await expect(details).toContainText(pepper.breed);
    await expect(details).toContainText(pepper.birth_date);
    await expect(details).toContainText(pepper.description);

    await page.getByRole("link", { name: "Back to all dogs" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("says 'Dog not found' for a dog that doesn't exist", async ({ page }) => {
    await page.goto("/dogs/999999");
    await expect(page.locator("#dog")).toHaveText("Dog not found");
    await expect(page).toHaveTitle("Dog not found – Pawprint");
  });
});
