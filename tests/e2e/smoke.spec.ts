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
