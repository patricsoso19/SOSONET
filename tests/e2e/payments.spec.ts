import { expect, test, type Page } from "@playwright/test";

const subscription = {
  id: "11111111-1111-4111-8111-111111111111",
  product_type: "subscription",
  product_key: "monthly",
  display_name: "Monthly Access",
  price_tzs: 12000,
  duration_days: 30,
  benefits: ["All movies"],
};
const movie = {
  id: "22222222-2222-4222-8222-222222222222",
  product_type: "movie",
  product_key: "movie-77",
  display_name: "The Return of Love",
  price_tzs: 2500,
  duration_days: null,
  benefits: [],
};

async function mockPaymentPage(page: Page, products = [subscription, movie], entitlements: () => { subscriptions: unknown[]; movies: unknown[] } = () => ({ subscriptions: [], movies: [] })) {
  await page.route("**/api/payments/entitlements", route =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(entitlements()) }),
  );
  await page.route("**/api/payments/products", route =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ products }) }),
  );
}

test.describe("SosoNet payment UI E2E (mocked API; not a live provider transaction)", () => {
  test("subscription checkout initiates Mobile Money Push and activates access after succeeded status", async ({ page }) => {
    let paid = false;
    await mockPaymentPage(page, [subscription, movie], () => paid ? { subscriptions: [{ id: "sub-e2e", ends_at: "2027-02-01T00:00:00Z", payment_products: { display_name: "Monthly Access" } }], movies: [] } : { subscriptions: [], movies: [] });
    let checkoutBody: Record<string, unknown> | null = null;
    await page.route("**/api/payments/checkout", async route => {
      checkoutBody = route.request().postDataJSON();
      await route.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify({ reference: "SSN-e2e-subscription", status: "sent" }) });
    });
    await page.route("**/api/payments/status", route => {
      paid = true;
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "succeeded" }) });
    });

    await page.goto("/account/payments");
    await expect(page.getByText("Monthly Access")).toBeVisible();
    await page.getByLabel("Namba ya simu ya Mobile Money").fill("0712345678");
    await page.getByRole("button", { name: "PAY NOW" }).first().click();
    await expect(page.getByText("Malipo yamefanikiwa", { exact: true })).toBeVisible();
    await expect(page.getByText("Active subscriptions")).toBeVisible();
    expect(checkoutBody).toMatchObject({ productId: subscription.id, phone: "0712345678" });
  });

  test("individual movie checkout sends the selected product and reflects the confirmed entitlement", async ({ page }) => {
    let paid = false;
    await mockPaymentPage(page, [subscription, movie], () => paid ? { subscriptions: [], movies: [{ id: "movie-e2e", movie_key: "movie-77", purchased_at: "2027-01-01T00:00:00Z", payment_products: { display_name: "The Return of Love" } }] } : { subscriptions: [], movies: [] });
    let checkoutBody: Record<string, unknown> | null = null;
    await page.route("**/api/payments/checkout", async route => {
      checkoutBody = route.request().postDataJSON();
      await route.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify({ reference: "SSN-e2e-movie", status: "sent" }) });
    });
    await page.route("**/api/payments/status", route => {
      paid = true;
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "succeeded" }) });
    });

    await page.goto("/account/payments?movie=movie-77");
    await expect(page.getByText("The Return of Love")).toBeVisible();
    await page.getByLabel("Namba ya simu ya Mobile Money").fill("0712345678");
    await page.locator("article").filter({ hasText: movie.display_name }).getByRole("button", { name: "PAY NOW" }).click();
    await expect(page.getByText("Malipo yamefanikiwa", { exact: true })).toBeVisible();
    await expect(page.getByText("Purchased movies")).toBeVisible();
    expect(checkoutBody).toMatchObject({ productId: movie.id, phone: "0712345678" });
  });

  test("pending Mobile Money Push does not grant access", async ({ page }) => {
    await mockPaymentPage(page, [subscription]);
    await page.route("**/api/payments/checkout", route =>
      route.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify({ reference: "SSN-e2e-pending", status: "sent" }) }),
    );
    await page.route("**/api/payments/status", route =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "pending" }) }),
    );

    await page.goto("/account/payments");
    await page.getByLabel("Namba ya simu ya Mobile Money").fill("0712345678");
    await page.getByRole("button", { name: "PAY NOW" }).click();
    await expect(page.getByText("Subiri uthibitisho wa malipo")).toBeVisible();
    await expect(page.getByText("Malipo yamefanikiwa")).toHaveCount(0);
  });

  test("failed Mobile Money payment is shown as failed and does not grant access", async ({ page }) => {
    await mockPaymentPage(page, [subscription]);
    await page.route("**/api/payments/checkout", route =>
      route.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify({ reference: "SSN-e2e-failed", status: "sent" }) }),
    );
    await page.route("**/api/payments/status", route =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "failed" }) }),
    );

    await page.goto("/account/payments");
    await page.getByLabel("Namba ya simu ya Mobile Money").fill("0712345678");
    await page.getByRole("button", { name: "PAY NOW" }).click();
    await expect(page.getByText("Malipo hayajakamilika", { exact: true })).toBeVisible();
    await expect(page.getByText("Malipo yamefanikiwa")).toHaveCount(0);
  });

  test("a succeeded payment status presents the continuation action after confirmation", async ({ page }) => {
    await mockPaymentPage(page, [movie]);
    let statusChecks = 0;
    await page.route("**/api/payments/checkout", route =>
      route.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify({ reference: "SSN-e2e-duplicate", status: "sent" }) }),
    );
    await page.route("**/api/payments/status", route => {
      statusChecks += 1;
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "succeeded" }) });
    });

    await page.goto("/account/payments?movie=movie-77");
    await page.getByLabel("Namba ya simu ya Mobile Money").fill("0712345678");
    await page.locator("article").filter({ hasText: movie.display_name }).getByRole("button", { name: "PAY NOW" }).click();
    await expect(page.getByText("Malipo yamefanikiwa", { exact: true })).toBeVisible();
    expect(statusChecks).toBeGreaterThanOrEqual(1);
    await expect(page.getByRole("link", { name: "Endelea" })).toBeVisible();
  });
});
