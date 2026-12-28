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
    { name: "desktop", width: 1440, height: 1000 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "mobile", width: 390, height: 844 },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await expect(article).toBeVisible();
    const poster = article.locator("a").first();
    const bounds = await poster.boundingBox();
    expect(bounds).not.toBeNull();
    expect((bounds?.height ?? 0) / (bounds?.width ?? 1)).toBeGreaterThan(1.4);
    expect((bounds?.height ?? 0) / (bounds?.width ?? 1)).toBeLessThan(1.6);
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
    { name: "desktop", width: 1440, height: 1000 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "mobile", width: 390, height: 844 },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await expect(page.getByRole("heading", { name: movieTitle, level: 1 })).toBeVisible();
    await page.screenshot({
      path: `test-results/nollywood-detail-${viewport.name}.png`,
      fullPage: true,
    });
  }
});
