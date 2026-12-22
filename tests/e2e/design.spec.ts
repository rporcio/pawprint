import { expect, test, type Page } from "@playwright/test";
import { biscuit, pepper, resetDogs } from "./helpers";

// Checks the scrapbook look described in docs/design/README.md.

const wide = { width: 1280, height: 900 };
const phone = { width: 390, height: 844 };

const longNamed = {
  name: "Maximilian" + "x".repeat(80),
  breed: "Breed" + "y".repeat(80),
  birth_date: "2020-01-01",
  description: "Woof".repeat(60),
};

test.beforeEach(() => {
  resetDogs();
});

async function openDogPage(page: Page, name: string) {
  await page.goto("/");
  await page.getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

// Opens the home page or Pepper's page, and waits until it has loaded its dogs.
async function openPage(page: Page, which: "home" | "dog") {
  if (which === "dog") return openDogPage(page, "Pepper");
  await page.goto("/");
  await expect(page.locator(".dog-card")).toHaveCount(2);
}

// Where an element is on the page. Fails if it isn't shown.
async function boxOf(page: Page, selector: string, index = 0) {
  const box = await page.locator(selector).nth(index).boundingBox();
  if (!box) throw new Error(selector + " is not visible");
  return box;
}

async function expectNoSidewaysScroll(page: Page) {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra).toBeLessThanOrEqual(0);
}

for (const which of ["home", "dog"] as const) {
  test.describe(`${which} page`, () => {
    test("uses the shared stylesheet and has no styles of its own", async ({ page }) => {
      await openPage(page, which);
      await expect(page.locator('link[rel="stylesheet"]')).toHaveAttribute("href", "/styles.css");
      await expect(page.locator("style")).toHaveCount(0);
      // The pink background proves the stylesheet was really applied.
      await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 211, 203)");
    });

    test("loads its fonts, and nothing from other websites", async ({ page, baseURL }) => {
      const otherSites: string[] = [];
      page.on("request", (request) => {
        if (new URL(request.url()).origin !== baseURL) otherSites.push(request.url());
      });
      await openPage(page, which);
      const loaded = await page.evaluate(async () => {
        await document.fonts.ready;
        const families: string[] = [];
        document.fonts.forEach((font) => {
          if (font.status === "loaded") families.push(font.family.replaceAll('"', ""));
        });
        return families;
      });
      expect(loaded).toEqual(expect.arrayContaining(["Baloo 2", "Nunito", "Patrick Hand"]));
      expect(otherSites).toEqual([]);
    });

    test("has buttons and fields at least 44px high", async ({ page }) => {
      await openPage(page, which);
      const heights = () =>
        page
          .locator("button:visible, input:visible, textarea:visible")
          .evaluateAll((all) => all.map((element) => element.getBoundingClientRect().height));
      const before = await heights();
      await page.getByRole("button", { name: which === "home" ? "Add a dog" : "Edit" }).click();
      await expect(page.getByLabel("Name")).toBeVisible();
      const withForm = await heights();
      expect(withForm.length).toBeGreaterThanOrEqual(6); // four fields, Save and Cancel
      expect(Math.min(...before, ...withForm)).toBeGreaterThanOrEqual(44);
    });

    test("shows a visible outline on whatever has keyboard focus", async ({ page }) => {
      await openPage(page, which);
      await page.keyboard.press("Tab");
      const focused = page.locator(":focus");
      await expect(focused).toHaveCSS("outline-style", "solid");
      await expect(focused).toHaveCSS("outline-width", "3px");
    });
  });
}

test.describe("photo placeholder", () => {
  test("is shown for every dog on the home page, with its name as caption", async ({ page }) => {
    await page.goto("/");
    const cards = page.locator(".dog-card");
    await expect(cards).toHaveCount(2);
    for (const dog of [biscuit, pepper]) {
      const card = cards.filter({ hasText: dog.name });
      await expect(card).toHaveCount(1);
      await expect(card.getByRole("img", { name: "No photo yet" })).toBeVisible();
      await expect(card.locator(".caption")).toHaveText(dog.name);
    }
  });

  test("is shown on the dog's page, with its name as caption", async ({ page }) => {
    await openDogPage(page, "Pepper");
    await expect(page.getByRole("img", { name: "No photo yet" })).toBeVisible();
    await expect(page.locator(".caption")).toHaveText("Pepper");
  });
});

test.describe("layout", () => {
  test("home page: dogs are side by side on a wide screen", async ({ page }) => {
    await page.setViewportSize(wide);
    await openPage(page, "home");
    const first = await boxOf(page, ".dog-card", 0);
    const second = await boxOf(page, ".dog-card", 1);
    expect(second.x).toBeGreaterThanOrEqual(first.x + first.width);
    expect(second.y).toBe(first.y);
  });

  test("home page: dogs are one below another on a phone", async ({ page }) => {
    await page.setViewportSize(phone);
    await openPage(page, "home");
    const first = await boxOf(page, ".dog-card", 0);
    const second = await boxOf(page, ".dog-card", 1);
    expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
  });

  test("dog page: the photo is left of the details on a wide screen", async ({ page }) => {
    await page.setViewportSize(wide);
    await openPage(page, "dog");
    const photo = await boxOf(page, ".photo");
    const details = await boxOf(page, ".details");
    expect(details.x).toBeGreaterThanOrEqual(photo.x + photo.width);
    expect(details.y).toBeLessThan(photo.y + photo.height);
  });

  test("dog page: the photo is above the details on a phone", async ({ page }) => {
    await page.setViewportSize(phone);
    await openPage(page, "dog");
    const photo = await boxOf(page, ".photo");
    const details = await boxOf(page, ".details");
    expect(details.y).toBeGreaterThanOrEqual(photo.y + photo.height);
  });
});

test.describe("on a phone, nothing scrolls sideways", () => {
  test.use({ viewport: phone });

  for (const [title, dog] of [
    ["ordinary texts", pepper],
    ["a very long name, breed and description", longNamed],
  ] as const) {
    test(`home page with ${title}`, async ({ page }) => {
      resetDogs([biscuit, dog]);
      await openPage(page, "home");
      await expectNoSidewaysScroll(page);
      await page.getByRole("button", { name: "Add a dog" }).click();
      await expect(page.locator("#add-form")).toBeVisible();
      await expectNoSidewaysScroll(page);
    });

    test(`dog page with ${title}`, async ({ page }) => {
      resetDogs([dog]);
      await openDogPage(page, dog.name);
      await expectNoSidewaysScroll(page);
      await page.getByRole("button", { name: "Edit" }).click();
      await expect(page.locator("#edit-form")).toBeVisible();
      await expectNoSidewaysScroll(page);
    });
  }
});

test.describe("messages and errors", () => {
  const white = "rgb(255, 255, 255)";
  const red = "rgb(176, 0, 32)";

  // A neutral message: ordinary text in a white panel.
  async function expectMessage(page: Page, text: string) {
    const message = page.locator(".message");
    await expect(message).toContainText(text);
    await expect(message).toHaveCSS("background-color", white);
    await expect(message).toHaveCSS("color", "rgb(58, 24, 34)");
  }

  // An error: red text in a red outline, on white.
  async function expectError(page: Page, text: string) {
    const error = page.locator(".error").filter({ hasText: text });
    await expect(error).toBeVisible();
    await expect(error).toHaveCSS("background-color", white);
    await expect(error).toHaveCSS("color", red);
    await expect(error).toHaveCSS("border-top-color", red);
    await expect(error).toHaveCSS("border-top-style", "solid");
  }

  for (const url of ["/", "/dogs/1"]) {
    test(`${url} shows Loading as a message, and a failure as an error`, async ({ page }) => {
      // Hold back the server's answer until "Loading…" has been checked.
      let answer = () => {};
      const mayAnswer = new Promise<void>((resolve) => (answer = resolve));
      await page.route("**/api/dogs**", async (route) => {
        await mayAnswer;
        await route.fulfill({ status: 500, json: {} });
      });
      await page.goto(url);
      await expectMessage(page, "Loading…");
      answer();
      await expectError(page, url === "/" ? "Could not load dogs." : "Could not load the dog.");
    });
  }

  test("'No dogs yet.' and 'Dog not found' are messages", async ({ page }) => {
    resetDogs([]);
    await page.goto("/");
    await expectMessage(page, "No dogs yet.");
    await page.goto("/dogs/999999");
    await expectMessage(page, "Dog not found");
  });

  test("a rejected form shows an error", async ({ page }) => {
    await openPage(page, "dog");
    await page.getByRole("button", { name: "Edit" }).click();
    await expect(page.locator("#form-error")).toBeHidden();
    await page.getByLabel("Birth date").fill("2999-01-01");
    await page.getByRole("button", { name: "Save" }).click();
    await expectError(page, "Birth date can't be in the future");
  });

  test("a failed delete shows an error at that dog", async ({ page }) => {
    await openPage(page, "home");
    await page.route("**/api/dogs/*", (route) => route.fulfill({ status: 500, json: {} }));
    page.once("dialog", (dialog) => dialog.accept());
    await page.locator(".dog-card").first().getByRole("button", { name: "Delete" }).click();
    await expectError(page, "Could not delete the dog.");
    await expect(page.locator(".error:visible")).toHaveCount(1);
  });
});
