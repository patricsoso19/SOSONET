import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/payments/supabase", () => ({ resolvePaymentOwnerId: vi.fn(async (hashes: string[]) => hashes[0]) }));
import { resolvePaymentUserId } from "@/lib/payments/identity";
const user = (overrides: Record<string, unknown> = {}) => ({
  id:"existing-json-auth-id", fullName:"Test User", email:null, emailVerified:false,
  phone:null, phoneVerified:false, passwordHash:null, avatarUrl:null, linkedProviders:[],
  watchlist:[], favorites:[], history:[], searchHistory:[],
  preferences:{favoriteGenres:[],preferredLanguages:["en"],preferredCategories:["movies"]},
  createdAt:"2027-01-01T00:00:00.000Z",updatedAt:"2027-01-01T00:00:00.000Z",...overrides,
});
describe("durable payment identity", () => {
  it("refuses to create payment ownership without a verified contact", async () => {
    process.env.AUTH_SECRET = "x".repeat(40);
    await expect(resolvePaymentUserId(user() as never)).rejects.toThrow("PAYMENT_IDENTITY_NOT_VERIFIED");
  });
  it("uses only verified email/phone identity, not the transient JSON user id", async () => {
    process.env.AUTH_SECRET = "x".repeat(40);
    const result = await resolvePaymentUserId(user({email:"USER@example.com",emailVerified:true}) as never);
    expect(result).toMatch(/^[a-f0-9]{64}$/);
  });
});
