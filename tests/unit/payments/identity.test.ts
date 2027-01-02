import { describe, expect, it, vi } from "vitest";
const { resolvePaymentOwnerId } = vi.hoisted(() => ({
  resolvePaymentOwnerId: vi.fn(async (authUserId: string) => `owner-for:${authUserId}`),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/payments/supabase", () => ({ resolvePaymentOwnerId }));
import { resolvePaymentUserId } from "@/lib/payments/identity";

const user = (overrides: Record<string, unknown> = {}) => ({
  id: "stable-json-auth-user-id", fullName: "Test User", email: null, emailVerified: false,
  phone: null, phoneVerified: false, passwordHash: null, avatarUrl: null, linkedProviders: [],
  watchlist: [], favorites: [], history: [], searchHistory: [],
  preferences: { favoriteGenres: [], preferredLanguages: ["en"], preferredCategories: ["movies"] },
  createdAt: "2027-01-01T00:00:00.000Z", updatedAt: "2027-01-01T00:00:00.000Z",
  ...overrides,
});

describe("stable payment ownership mapping", () => {
  it("rejects accounts without a verified email or phone", async () => {
    await expect(resolvePaymentUserId(user() as never)).rejects.toThrow("PAYMENT_IDENTITY_NOT_VERIFIED");
    expect(resolvePaymentOwnerId).not.toHaveBeenCalled();
  });
  it("maps verified accounts by the stable auth user ID, not their email", async () => {
    const result = await resolvePaymentUserId(user({ email: "first@example.com", emailVerified: true }) as never);
    expect(result).toBe("owner-for:stable-json-auth-user-id");
    expect(resolvePaymentOwnerId).toHaveBeenCalledWith("stable-json-auth-user-id");
  });
  it("keeps the same payment owner when a verified email changes", async () => {
    const first = await resolvePaymentUserId(user({ email: "old@example.com", emailVerified: true }) as never);
    const second = await resolvePaymentUserId(user({ email: "new@example.com", emailVerified: true }) as never);
    expect(first).toBe(second);
    expect(resolvePaymentOwnerId).toHaveBeenNthCalledWith(1, "stable-json-auth-user-id");
    expect(resolvePaymentOwnerId).toHaveBeenNthCalledWith(2, "stable-json-auth-user-id");
  });
  it("accepts a verified Tanzanian phone without requiring email", async () => {
    await expect(resolvePaymentUserId(user({ phone: "0712345678", phoneVerified: true }) as never))
      .resolves.toBe("owner-for:stable-json-auth-user-id");
  });
});
