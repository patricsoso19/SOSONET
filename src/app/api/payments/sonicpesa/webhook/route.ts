import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isValidSonicPesaEventHeader, verifySonicPesaSignature } from "@/lib/payments/webhook-signature";
import {
  getPaymentByReference,
  grantPaidEntitlement,
  markWebhookProcessed,
  recordWebhookEvent,
  updatePaymentStatus,
} from "@/lib/payments/supabase";
import { showPayment } from "@/lib/payments/sonicpesa";
import { verifyProviderTransaction } from "@/lib/payments/verification";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (!verifySonicPesaSignature(raw, request.headers.get("x-siliconie-signature"))) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let event: {
    id?: string;
    event?: string;
    transaction?: { reference?: string; kind?: string; status?: string };
  };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  if (!isValidSonicPesaEventHeader(event.event, request.headers.get("x-siliconie-event"))) {
    return NextResponse.json({ error: "Invalid event header." }, { status: 400 });
  }

  const id = event.id?.trim();
  const reference = event.transaction?.reference?.trim();
  if (!id || !reference || !event.event || event.transaction?.kind !== "collect") {
    return NextResponse.json({ error: "Invalid event payload." }, { status: 400 });
  }

  try {
    const inserted = await recordWebhookEvent({
      id,
      event: event.event,
      reference,
      payloadSha256: createHash("sha256").update(raw).digest("hex"),
    });
    if (!inserted) return NextResponse.json({ received: true, duplicate: true });

    const transaction = await getPaymentByReference(reference);
    if (!transaction) {
      return NextResponse.json({ error: "Unknown payment reference." }, { status: 404 });
    }

    // Never trust callback status alone: independently read the provider transaction.
    const provider = await showPayment(reference);
    const verification = verifyProviderTransaction(transaction, provider);

    if (verification.result === "mismatch") {
      await updatePaymentStatus(reference, "failed", `Provider verification mismatch: ${verification.reason}`);
      await markWebhookProcessed(id);
      return NextResponse.json({ received: true, rejected: "payment_mismatch" });
    }

    if (verification.result === "success") {
      await grantPaidEntitlement({
        reference,
        providerPaymentId: provider.id,
        amountTzs: transaction.amount_tzs,
        currency: provider.currency,
        phoneE164: transaction.phone_e164,
      });
    } else {
      await updatePaymentStatus(reference, provider.status, provider.detail);
    }

    await markWebhookProcessed(id);
    return NextResponse.json({ received: true });
  } catch {
    // Leave the event unprocessed so SonicPesa's retry can safely resume it.
    return NextResponse.json({ error: "Webhook processing failed; provider may retry." }, { status: 503 });
  }
}
