import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isNetlifyNonProductionContext } from "@/lib/supabase/server-config";
export function isValidSonicPesaEventHeader(event: string | undefined, header: string | null): boolean {
  return Boolean(event && header && ["payment.succeeded", "payment.failed"].includes(event) && header.trim() === event);
}

export function verifySonicPesaSignature(rawBody: string, header: string | null, nowSeconds = Math.floor(Date.now() / 1000)): boolean {
  if (isNetlifyNonProductionContext()) return false;
  const secret = process.env.SONICPESA_WEBHOOK_SECRET?.trim();
  if (!secret || !header) return false;
  const match = /^t=(\d+),v1=([a-f0-9]{64})$/i.exec(header.trim());
  if (!match) return false;
  const timestamp = Number(match[1]);
  if (!Number.isSafeInteger(timestamp) || Math.abs(nowSeconds - timestamp) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${match[1]}.${rawBody}`, "utf8").digest();
  const supplied = Buffer.from(match[2]!, "hex");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
