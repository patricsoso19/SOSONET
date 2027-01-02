import { describe, expect, it } from "vitest";
import { normalizeTanzanianMobile } from "@/lib/payments/phone";
describe("normalizeTanzanianMobile", () => {
  it("normalizes local Tanzanian mobile numbers", () => {
    expect(normalizeTanzanianMobile("0712 345 678")).toBe("+255712345678");
  });
  it("accepts international Tanzania format", () => {
    expect(normalizeTanzanianMobile("255712345678")).toBe("+255712345678");
  });
  it("rejects invalid and non-mobile formats", () => {
    expect(normalizeTanzanianMobile("12345")).toBeNull();
    expect(normalizeTanzanianMobile("+255221234567")).toBeNull();
    expect(normalizeTanzanianMobile("+254712345678")).toBeNull();
  });
});
