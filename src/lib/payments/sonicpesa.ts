import "server-only";
import { isNetlifyNonProductionContext } from "@/lib/supabase/server-config";

const BASE = "https://api.sonicpesa.com/api/v1/gateway";
export type SonicStatus = "pending" | "sent" | "succeeded" | "failed" | "expired";
export interface SonicTransaction {
  id: string; reference: string; kind: string; status: SonicStatus;
  amount: string; currency: string; account: string; detail?: string | null;
  payment?: string | null;
}
function credentials() {
  if (isNetlifyNonProductionContext()) throw new Error("SONICPESA_DISABLED_IN_NON_PRODUCTION_NETLIFY_CONTEXT");
  const key = process.env.SONICPESA_API_KEY?.trim();
  const business = process.env.SONICPESA_BUSINESS_ID?.trim();
  if (!key || !business) throw new Error("SONICPESA_NOT_CONFIGURED");
  return { key, business };
}
export async function sonicRequest(operation: "gateway.payment.collect" | "gateway.payment.show" | "gateway.payment.check", payload: Record<string, string>, idempotencyKey?: string): Promise<SonicTransaction> {
  const c = credentials();
  const response = await fetch(`${BASE}/${operation}`, {
    method: "POST",
    headers: {
      Authorization: `Key ${c.key}`,
      "Siliconie-Container": c.business,
      "Content-Type": "application/json",
      "Accept-Language": "en",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: JSON.stringify(payload),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const body = await response.json().catch(() => null) as { data?: SonicTransaction; message?: string; error?: string } | null;
  if (!response.ok || !body?.data) {
    throw new Error(`SONICPESA_REQUEST_FAILED_${response.status}:${(body?.message ?? body?.error ?? "Provider request failed").slice(0, 180)}`);
  }
  return body.data;
}
export const collectPayment = (input: { reference: string; amount: number; phone: string; description: string }) =>
  sonicRequest("gateway.payment.collect", {
    reference: input.reference, amount: String(input.amount), phone: input.phone.replace(/^\+/, ""),
    method: "mobile_money", description: input.description.slice(0, 180),
  }, input.reference);
export const showPayment = (reference: string) => sonicRequest("gateway.payment.show", { reference });
export const checkPayment = (reference: string) => sonicRequest("gateway.payment.check", { reference });
