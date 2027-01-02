import { expect, test } from "@playwright/test";

test("health endpoint responds with service status", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBe(true);
  const body = (await response.json()) as { status: string; service: string };
  expect(body.status).toBe("ok");
  expect(body.service).toBe("sosonet");
});

test("primary navigation routes render cleanly", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /SosoNet/i }).first()).toBeVisible();

  await page.goto("/about");
  await expect(page.getByRole("heading", { name: /About SosoNet/i })).toBeVisible();

  await page.goto("/library");
  await expect(page.getByRole("heading", { name: /My Library/i })).toBeVisible();
});


test("Nollywood homepage cards keep a portrait frame and clean metadata at desktop, tablet and mobile", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");

  const heading = page.getByRole("heading", { name: /Trending Nollywood/i });
  await expect(heading).toBeVisible();
  const section = heading.locator("xpath=ancestor::section[1]");
  const article = section.locator("article").first();
  await expect(article).toBeVisible();
  await expect(article.locator("h3").first()).toBeVisible();

  for (const viewport of [
    { name: "mobile-320", width: 320, height: 740 },
    { name: "mobile-375", width: 375, height: 812 },
    { name: "mobile-390", width: 390, height: 844 },
    { name: "mobile-430", width: 430, height: 932 },
    { name: "tablet-768", width: 768, height: 1024 },
    { name: "tablet-1024", width: 1024, height: 1366 },
    { name: "laptop-1280", width: 1280, height: 800 },
    { name: "desktop-1440", width: 1440, height: 1000 },
    { name: "large-1920", width: 1920, height: 1080 },
    { name: "tv-2560", width: 2560, height: 1440 },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await expect(article).toBeVisible();
    const poster = article.locator("a").first();
    const bounds = await poster.boundingBox();
    expect(bounds).not.toBeNull();
    expect((bounds?.height ?? 0) / (bounds?.width ?? 1)).toBeGreaterThan(1.4);
    expect((bounds?.height ?? 0) / (bounds?.width ?? 1)).toBeLessThan(1.6);
    const foregroundArtwork = poster.locator("img").last();
    await expect(foregroundArtwork).toHaveCSS("object-fit", "cover");
    const horizontalOverflow = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(horizontalOverflow).toBeLessThanOrEqual(1);
    await expect(article.getByText(/Nollywood|views|Coming Soon/i)).toHaveCount(0);
    await page.screenshot({
      path: `test-results/nollywood-home-${viewport.name}.png`,
      fullPage: true,
    });
  }

  const movieTitle = (await article.locator("h3").first().innerText()).trim();
  await article.locator("a").first().click();
  await expect(page.getByRole("heading", { name: movieTitle, level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Movie Information/i })).toBeVisible();

  for (const viewport of [
    { name: "mobile-320", width: 320, height: 740 },
    { name: "mobile-375", width: 375, height: 812 },
    { name: "mobile-390", width: 390, height: 844 },
    { name: "mobile-430", width: 430, height: 932 },
    { name: "tablet-768", width: 768, height: 1024 },
    { name: "tablet-1024", width: 1024, height: 1366 },
    { name: "laptop-1280", width: 1280, height: 800 },
    { name: "desktop-1440", width: 1440, height: 1000 },
    { name: "large-1920", width: 1920, height: 1080 },
    { name: "tv-2560", width: 2560, height: 1440 },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await expect(page.getByRole("heading", { name: movieTitle, level: 1 })).toBeVisible();
    const detailPoster = page.locator("section").first().locator(`img[alt="${movieTitle}"]`).last();
    await expect(detailPoster).toHaveCSS("object-fit", "cover");
    await page.screenshot({
      path: `test-results/nollywood-detail-${viewport.name}.png`,
      fullPage: true,
    });
  }
});

test("OKOSISI uses synopsis-supported genres and a 16:9 Nollywood artwork frame", async ({ page }) => {
  await page.goto("/movie/yt-CKkuFOL0LSk");
  await expect(page.getByRole("heading", { name: "OKOSISI", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Drama", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Family", exact: true })).toBeVisible();

  const poster = page.locator("section").first().locator('img[alt="OKOSISI"]').last();
  await expect(poster).toHaveCSS("object-fit", "cover");
  const posterFrame = poster.locator("xpath=ancestor::div[contains(@class, 'aspect-video')]");
  await expect(posterFrame).toHaveCSS("aspect-ratio", "16 / 9");
  const posterBounds = await posterFrame.boundingBox();
  expect(posterBounds).not.toBeNull();
  expect(posterBounds?.width ?? 0).toBeGreaterThan(0);
  expect(posterBounds?.height ?? 0).toBeGreaterThan(0);

  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole("link", { name: "Drama", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Family" })).toBeVisible();
    const horizontalOverflow = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(horizontalOverflow).toBeLessThanOrEqual(1);
  }
});


test("dedicated Nollywood archive route renders and remains responsive", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await page.goto("/nollywood");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: /Nollywood/i }).first()).toBeVisible();
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});
