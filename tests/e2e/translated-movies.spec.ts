import { expect, test } from "@playwright/test";

const TEST_POSTER_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600" viewBox="0 0 400 600"><rect width="400" height="600" fill="#182235"/><path d="M0 450 L400 220 V600 H0Z" fill="#dc2626"/><circle cx="200" cy="210" r="82" fill="#f3f5f8"/></svg>';

async function mockRemotePosters(page: import("@playwright/test").Page) {
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (request.resourceType() === "image" && request.url().startsWith("https://")) {
      await route.fulfill({
        status: 200,
        contentType: "image/svg+xml",
        body: TEST_POSTER_SVG,
      });
      return;
    }
    await route.continue();
  });
}

test("translated movies supports mobile search, genre filtering, source filtering, sorting, details and infinite scrolling", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockRemotePosters(page);
  const response = await page.goto("/translated-movies");
  expect(response?.ok()).toBe(true);

  await expect(page.getByRole("heading", { name: "Movies za Kutafsiriwa" })).toBeVisible();
  await expect(page.getByText("440 kati ya 440 movies")).toBeVisible();
  await expect(page.getByText(/Genre, lugha ya sauti na aina ya tafsiri/i)).toBeVisible();
  const firstPoster = page.locator('article img[alt]:not([alt=""])').first();
  await expect.poll(() => firstPoster.evaluate((image) => (image as HTMLImageElement).naturalWidth), { timeout: 15000 }).toBeGreaterThan(0);
  await expect(firstPoster).toHaveCSS("object-fit", "contain");
  await page.screenshot({ path: testInfo.outputPath("translated-movies-mobile.png"), fullPage: false });
  await expect(page.getByRole("navigation", { name: "Chagua genre" })).toBeVisible();

  const grid = page.locator("section .grid.grid-cols-2").first();
  expect(await grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length)).toBe(2);
  await expect(page.locator("article")).toHaveCount(36);

  await page.getByRole("combobox", { name: "Panga movies" }).selectOption("year-desc");
  await page.getByRole("combobox", { name: "Chanzo cha katalogi" }).selectOption("castilla");
  await expect(page.getByText("246 kati ya 440 movies")).toBeVisible();

  await page.getByRole("searchbox").fill("SISU");
  await expect(page.locator("article")).toHaveCount(2);
  await page.getByRole("button", { name: /Other/ }).click();
  await expect(page.locator("article")).toHaveCount(2);
  await page.locator('article a[href*="castilla-100"]').first().click();
  await expect(page.getByRole("heading", { name: "SISU", exact: true })).toBeVisible();
  await expect(page.getByText(/dubbing au subtitles/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Watch Now|Download/i })).toHaveCount(0);

  await page.getByRole("link", { name: /Rudi kwenye Movies za Kutafsiriwa/ }).click();
  await expect(page.locator("article")).toHaveCount(36);
  await page.getByRole("combobox", { name: "Chanzo cha katalogi" }).selectOption("all");
  await page.getByRole("combobox", { name: "Panga movies" }).selectOption("title-asc");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator("article")).toHaveCount(72, { timeout: 15000 });

  const cardHrefs = await page.locator("article > a:first-child").evaluateAll((anchors) =>
    anchors.map((anchor) => (anchor as HTMLAnchorElement).href),
  );
  expect(new Set(cardHrefs).size).toBe(72);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("translated movies grid remains responsive on large desktop and existing movies route remains available", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await mockRemotePosters(page);
  const response = await page.goto("/translated-movies");
  expect(response?.ok()).toBe(true);

  const grid = page.locator("section .grid.grid-cols-2").first();
  expect(await grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length)).toBe(7);
  const firstPoster = page.locator('article img[alt]:not([alt=""])').first();
  await expect.poll(() => firstPoster.evaluate((image) => (image as HTMLImageElement).naturalWidth), { timeout: 15000 }).toBeGreaterThan(0);
  await expect(firstPoster).toHaveCSS("object-fit", "contain");
  await page.screenshot({ path: testInfo.outputPath("translated-movies-desktop.png"), fullPage: false });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  const moviesResponse = await page.goto("/movies");
  expect(moviesResponse?.status()).toBe(200);
  await expect(page.locator("header")).toBeVisible();
});
