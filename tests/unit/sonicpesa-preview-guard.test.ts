import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { collectPayment } from "@/lib/payments/sonicpesa";
import { verifySonicPesaSignature } from "@/lib/payments/webhook-signature";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("SonicPesa Deploy Preview safety", () => {
  it("does not call the live gateway from non-production Netlify contexts", async () => {
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("CONTEXT", "deploy-preview");
    vi.stubEnv("SONICPESA_API_KEY", "production-provider-key");
    vi.stubEnv("SONICPESA_BUSINESS_ID", "production-business");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(collectPayment({
      reference: "PREVIEW-TEST-001",
      amount: 1000,
      phone: "+255712345678",
      description: "Preview test",
    })).rejects.toThrow("SONICPESA_DISABLED_IN_NON_PRODUCTION_NETLIFY_CONTEXT");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects correctly signed Production webhooks in Deploy Preview", () => {
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("CONTEXT", "deploy-preview");
    vi.stubEnv("SONICPESA_WEBHOOK_SECRET", "production-webhook-secret");
    const rawBody = JSON.stringify({ event: "payment.succeeded" });
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", "production-webhook-secret")
      .update(`${timestamp}.${rawBody}`, "utf8")
      .digest("hex");

    expect(
      verifySonicPesaSignature(rawBody, `t=${timestamp},v1=${signature}`, timestamp),
    ).toBe(false);
  });
});
