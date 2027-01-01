import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { verifySonicPesaSignature } from "@/lib/payments/webhook-signature";
import { getPaymentByReference, grantPaidEntitlement, markWebhookProcessed, recordWebhookEvent, updatePaymentStatus } from "@/lib/payments/supabase";
import { showPayment } from "@/lib/payments/sonicpesa";
export const dynamic = "force-dynamic";
export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (!verifySonicPesaSignature(raw, request.headers.get("x-siliconie-signature"))) return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  let event: { id?: string; event?: string; transaction?: { reference?: string; kind?: string; status?: string } };
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  const id = event.id?.trim();
  const reference = event.transaction?.reference?.trim();
  if (!id || !reference || !event.event || event.transaction?.kind !== "collect") return NextResponse.json({ error: "Invalid event payload." }, { status: 400 });
  try {
    const inserted = await recordWebhookEvent({ id, event: event.event, reference, payloadSha256: createHash("sha256").update(raw).digest("hex") });
    if (!inserted) return NextResponse.json({ received: true, duplicate: true });
    const tx = await getPaymentByReference(reference);
    if (!tx) return NextResponse.json({ error: "Unknown payment reference." }, { status: 404 });
    const verified = await showPayment(reference);
    if (verified.reference !== reference || verified.kind !== "collect") return NextResponse.json({ error: "Provider transaction mismatch." }, { status: 409 });
    if (verified.status === "succeeded") {
      if (Number(verified.amount) !== Number(tx.amount_tzs) || verified.currency !== "TZS" || verified.account.replace(/^\+/, "") !== tx.phone_e164.replace(/^\+/, "")) {
        await updatePaymentStatus(reference, "failed", "Provider amount, currency or phone mismatch.");
        await markWebhookProcessed(id);
        return NextResponse.json({ received: true, rejected: "payment_mismatch" });
      }
      await grantPaidEntitlement({ reference, providerPaymentId: verified.id, amountTzs: tx.amount_tzs, currency: verified.currency, phoneE164: tx.phone_e164 });
    } else {
      await updatePaymentStatus(reference, verified.status, verified.detail);
    }
    await markWebhookProcessed(id);
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Webhook processing failed; provider may retry." }, { status: 503 });
  }
}
