import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { recordWebhookEvent } from "@/lib/payments/supabase";
const response = (value: unknown) => ({ ok:true,status:200,text:async()=>JSON.stringify(value) }) as Response;
describe("SonicPesa webhook event idempotency", () => {
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.SUPABASE_URL; delete process.env.SUPABASE_SERVICE_ROLE_KEY; });
  it("accepts a newly inserted event once", async () => {
    process.env.SUPABASE_URL="https://project.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY="server-only-test-key";
    const fetchMock=vi.fn().mockResolvedValue(response([{event_id:"evt-1"}]));
    vi.stubGlobal("fetch",fetchMock);
    expect(await recordWebhookEvent({id:"evt-1",event:"payment.succeeded",reference:"SSN-1",payloadSha256:"a".repeat(64)})).toBe(true);
    expect(fetchMock).toHaveBeenCalledOnce();
  });
  it("ignores an already processed duplicate", async () => {
    process.env.SUPABASE_URL="https://project.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY="server-only-test-key";
    const fetchMock=vi.fn()
      .mockResolvedValueOnce(response([]))
      .mockResolvedValueOnce(response([{processed_at:"2027-01-01T00:00:00Z"}]));
    vi.stubGlobal("fetch",fetchMock);
    expect(await recordWebhookEvent({id:"evt-1",event:"payment.succeeded",reference:"SSN-1",payloadSha256:"a".repeat(64)})).toBe(false);
  });
  it("rejects a duplicate event ID carrying a different payload hash", async () => {
    process.env.SUPABASE_URL="https://project.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY="server-only-test-key";
    const fetchMock=vi.fn()
      .mockResolvedValueOnce(response([]))
      .mockResolvedValueOnce(response([{processed_at:null,payload_sha256:"b".repeat(64)}]));
    vi.stubGlobal("fetch",fetchMock);
    expect(await recordWebhookEvent({id:"evt-1",event:"payment.succeeded",reference:"SSN-1",payloadSha256:"a".repeat(64)})).toBe(false);
  });
  it("allows an unprocessed duplicate to retry after a transient failure", async () => {
    process.env.SUPABASE_URL="https://project.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY="server-only-test-key";
    const fetchMock=vi.fn()
      .mockResolvedValueOnce(response([]))
      .mockResolvedValueOnce(response([{processed_at:null,payload_sha256:"a".repeat(64)}]));
    vi.stubGlobal("fetch",fetchMock);
    expect(await recordWebhookEvent({id:"evt-1",event:"payment.succeeded",reference:"SSN-1",payloadSha256:"a".repeat(64)})).toBe(true);
  });
});
