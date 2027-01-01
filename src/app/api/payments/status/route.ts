import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRequestUser } from "@/lib/auth/session";
import { getPaymentByReference, updatePaymentStatus, grantPaidEntitlement } from "@/lib/payments/supabase";
import { showPayment, checkPayment } from "@/lib/payments/sonicpesa";
import { resolvePaymentUserId } from "@/lib/payments/identity";
export const dynamic = "force-dynamic";
const schema = z.object({ reference: z.string().min(8).max(100), refresh: z.boolean().optional() });
export async function POST(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  let paymentUserId: string;
  try { paymentUserId = await resolvePaymentUserId(user); }
  catch { return NextResponse.json({ error: "Verified account identity required." }, { status: 403 }); }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid payment reference." }, { status: 400 });
  try {
    const tx = await getPaymentByReference(parsed.data.reference);
    if (!tx || tx.user_id !== paymentUserId) return NextResponse.json({ error: "Payment not found." }, { status: 404 });
    if (tx.state === "paid") return NextResponse.json({ status: "succeeded" });
    if (tx.state !== "pending") return NextResponse.json({ status: tx.state });
    const provider = parsed.data.refresh ? await checkPayment(tx.reference) : await showPayment(tx.reference);
    if (provider.reference !== tx.reference || provider.kind !== "collect") return NextResponse.json({ error: "Provider transaction mismatch." }, { status: 502 });
    if (provider.status === "succeeded") {
      if (Number(provider.amount) !== Number(tx.amount_tzs) || provider.currency !== "TZS" || provider.account.replace(/^\+/, "") !== tx.phone_e164.replace(/^\+/, "")) {
        await updatePaymentStatus(tx.reference, "failed", "Provider amount, currency or phone mismatch.");
        return NextResponse.json({ status: "failed", error: "Payment verification failed." }, { status: 409 });
      }
      await grantPaidEntitlement({ reference: tx.reference, providerPaymentId: provider.id, amountTzs: tx.amount_tzs, currency: provider.currency, phoneE164: tx.phone_e164 });
      return NextResponse.json({ status: "succeeded" });
    }
    await updatePaymentStatus(tx.reference, provider.status, provider.detail);
    return NextResponse.json({ status: provider.status });
  } catch {
    return NextResponse.json({ error: "Unable to check payment status right now." }, { status: 502 });
  }
}
