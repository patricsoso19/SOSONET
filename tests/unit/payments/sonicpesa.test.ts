import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { collectPayment } from "@/lib/payments/sonicpesa";
describe("SonicPesa Gateway client", () => {
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.SONICPESA_API_KEY; delete process.env.SONICPESA_BUSINESS_ID; });
  it("sends the official mobile money collect request with idempotency", async () => {
    process.env.SONICPESA_API_KEY = "test-key";
    process.env.SONICPESA_BUSINESS_ID = "business-1";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({data:{
      id:"provider-1",reference:"SSN-test-ref",kind:"collect",status:"sent",
      amount:"1500.00",currency:"TZS",account:"255712345678",payment:"provider-payment-1"
    }}),{status:200,headers:{"Content-Type":"application/json"}}));
    vi.stubGlobal("fetch",fetchMock);
    const result=await collectPayment({reference:"SSN-test-ref",amount:1500,phone:"255712345678",description:"SosoNet plan"});
    expect(result.status).toBe("sent");
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url,init]=fetchMock.mock.calls[0] as unknown as [string,RequestInit];
    expect(url).toBe("https://api.sonicpesa.com/api/v1/gateway/gateway.payment.collect");
    expect((init.headers as Record<string,string>).Authorization).toBe("Key test-key");
    expect((init.headers as Record<string,string>)["Siliconie-Container"]).toBe("business-1");
    expect((init.headers as Record<string,string>)["Idempotency-Key"]).toBe("SSN-test-ref");
    expect(JSON.parse(String(init.body))).toEqual({
      reference:"SSN-test-ref",amount:"1500",phone:"255712345678",
      method:"mobile_money",description:"SosoNet plan"
    });
  });
});
