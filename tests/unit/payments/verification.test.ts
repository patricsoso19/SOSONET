import { describe, expect, it } from "vitest";
import { verifyProviderTransaction } from "@/lib/payments/verification";
const expected = { reference:"SSN-ref-1", amount_tzs:1500, currency:"TZS" as const, phone_e164:"+255712345678" };
const provider = (overrides: Record<string, unknown> = {}) => ({
  reference:"SSN-ref-1",kind:"collect",status:"pending",amount:"1500.00",
  currency:"TZS",account:"255712345678",...overrides,
});
describe("SonicPesa transaction verification", () => {
  it("keeps pending and sent transactions pending", () => {
    expect(verifyProviderTransaction(expected,provider({status:"pending"}) as never).result).toBe("pending");
    expect(verifyProviderTransaction(expected,provider({status:"sent"}) as never).result).toBe("pending");
  });
  it("recognizes failed and expired transactions without granting access", () => {
    expect(verifyProviderTransaction(expected,provider({status:"failed"}) as never).result).toBe("failed");
    expect(verifyProviderTransaction(expected,provider({status:"expired"}) as never).result).toBe("failed");
    expect(verifyProviderTransaction(expected,provider({status:"cancelled"}) as never).result).toBe("failed");
  });
  it("accepts succeeded only when reference, kind, amount, currency and phone match", () => {
    expect(verifyProviderTransaction(expected,provider({status:"succeeded"}) as never).result).toBe("success");
    expect(verifyProviderTransaction(expected,provider({status:"succeeded",amount:"1501"}) as never)).toEqual({result:"mismatch",reason:"amount"});
    expect(verifyProviderTransaction(expected,provider({status:"succeeded",currency:"USD"}) as never)).toEqual({result:"mismatch",reason:"currency"});
    expect(verifyProviderTransaction(expected,provider({status:"succeeded",account:"255712345679"}) as never)).toEqual({result:"mismatch",reason:"phone"});
    expect(verifyProviderTransaction(expected,provider({status:"succeeded",reference:"another"}) as never)).toEqual({result:"mismatch",reason:"reference_or_kind"});
    expect(verifyProviderTransaction(expected,provider({status:"succeeded",kind:"pay_out"}) as never)).toEqual({result:"mismatch",reason:"reference_or_kind"});
  });
});
