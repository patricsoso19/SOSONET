import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
vi.mock("server-only", () => ({}));
import { isValidSonicPesaEventHeader, verifySonicPesaSignature } from "@/lib/payments/webhook-signature";
describe("SonicPesa webhook signature", () => {
  const now = 1_767_000_000;
  const raw = '{"id":"evt-1","event":"payment.succeeded"}';
  beforeEach(() => { process.env.SONICPESA_WEBHOOK_SECRET = "test-webhook-secret"; });
  function header(timestamp: number, body = raw) {
    const signature = createHmac("sha256", process.env.SONICPESA_WEBHOOK_SECRET!).update(`${timestamp}.${body}`).digest("hex");
    return `t=${timestamp},v1=${signature}`;
  }
  it("requires the documented event header to match the signed JSON event", () => {
    expect(isValidSonicPesaEventHeader("payment.succeeded", "payment.succeeded")).toBe(true);
    expect(isValidSonicPesaEventHeader("payment.failed", "payment.failed")).toBe(true);
    expect(isValidSonicPesaEventHeader("payment.succeeded", "payment.failed")).toBe(false);
    expect(isValidSonicPesaEventHeader("payment.succeeded", null)).toBe(false);
    expect(isValidSonicPesaEventHeader("payment.refunded", "payment.refunded")).toBe(false);
  });
  it("accepts a valid signature over the exact raw body", () => {
    expect(verifySonicPesaSignature(raw, header(now), now)).toBe(true);
  });
  it("rejects modified bodies and invalid signatures", () => {
    expect(verifySonicPesaSignature(raw + " ", header(now), now)).toBe(false);
    expect(verifySonicPesaSignature(raw, "t=1,v1=bad", now)).toBe(false);
  });
  it("rejects timestamps outside the five-minute window", () => {
    expect(verifySonicPesaSignature(raw, header(now - 301), now)).toBe(false);
    expect(verifySonicPesaSignature(raw, header(now + 301), now)).toBe(false);
  });
});
