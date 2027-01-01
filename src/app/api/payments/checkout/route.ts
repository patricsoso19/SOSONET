import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRequestUser } from "@/lib/auth/session";
import { checkRateLimit, getClientIdentifier } from "@/lib/security";
import { normalizeTanzanianMobile } from "@/lib/payments/phone";
import { createPaymentTransaction, getActiveProduct, getActiveMovieProduct, updatePaymentStatus, userAlreadyOwnsMovie } from "@/lib/payments/supabase";
import { collectPayment } from "@/lib/payments/sonicpesa";
import { resolvePaymentUserId } from "@/lib/payments/identity";
export const dynamic = "force-dynamic";
const schema = z.object({ productId: z.string().uuid().optional(), movieKey: z.string().trim().min(1).max(160).optional(), phone: z.string().min(7).max(24) }).refine(v => Boolean(v.productId) !== Boolean(v.movieKey));
export async function POST(request: NextRequest) {
  const limit = checkRateLimit(`payment-checkout:${getClientIdentifier(request.headers)}`, 6, 60_000);
  if (!limit.allowed) return NextResponse.json({ error: "Too many payment attempts. Try again shortly." }, { status: 429 });
  const user = await getRequestUser(request);
  if (!user?.id || typeof user.id !== "string" || user.id.length > 160) return NextResponse.json({ error: "Sign in before making a purchase." }, { status: 401 });
  let paymentUserId: string;
  try { paymentUserId = await resolvePaymentUserId(user); }
  catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code.includes("PAYMENT_IDENTITY_NOT_VERIFIED")) return NextResponse.json({ error: "Verify your email or phone number before making a purchase." }, { status: 403 });
    return NextResponse.json({ error: "Your payment identity could not be verified. Please try again later." }, { status: 503 });
  }
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid product and enter your mobile number." }, { status: 400 });
  const phone = normalizeTanzanianMobile(parsed.data.phone);
  if (!phone) return NextResponse.json({ error: "Enter a valid Tanzania mobile number, e.g. 0712345678." }, { status: 400 });
  try {
    const product = parsed.data.productId
      ? await getActiveProduct(parsed.data.productId)
      : await getActiveMovieProduct(parsed.data.movieKey!);
    if (!product) return NextResponse.json({ error: "This product is unavailable or has no configured price." }, { status: 404 });
    if (product.product_type === "movie" && await userAlreadyOwnsMovie(user.id, product.product_key)) return NextResponse.json({ error: "You already own this movie." }, { status: 409 });
    const reference = `SSN-${Date.now().toString(36)}-${randomUUID().replace(/-/g, "").slice(0, 12)}`;
    const transaction = await createPaymentTransaction({ reference, user_id: paymentUserId, product, phone_e164: phone });
    try {
      const provider = await collectPayment({ reference, amount: product.price_tzs, phone, description: `SosoNet ${product.display_name}` });
      if (provider.reference !== reference || provider.kind !== "collect") throw new Error("SONICPESA_RESPONSE_MISMATCH");
      await updatePaymentStatus(reference, provider.status, provider.detail);
      return NextResponse.json({ reference, status: provider.status, message: provider.status === "sent" ? "Check your phone and approve the Mobile Money prompt." : "Payment request created." }, { status: 202 });
    } catch (error) {
      // A timeout/5xx can happen after the provider accepted the push. Keep the
      // transaction pending so show()/check() can reconcile it; never guess failure.
      if (error instanceof Error && error.message.includes("SONICPESA_NOT_CONFIGURED")) {
        await updatePaymentStatus(reference, "failed", "SonicPesa is not configured.").catch(() => {});
        throw error;
      }
      return NextResponse.json({
        reference,
        status: "pending",
        message: "Ombi limehifadhiwa lakini hatujapata majibu ya mtandao. Angalia simu yako; hali itakaguliwa tena.",
      }, { status: 202 });
    }
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code.includes("SONICPESA_NOT_CONFIGURED")) return NextResponse.json({ error: "Mobile Money payments are not configured yet." }, { status: 503 });
    if (code.includes("PAYMENTS_DATABASE_NOT_CONFIGURED")) return NextResponse.json({ error: "Payment storage is not configured yet." }, { status: 503 });
    return NextResponse.json({ error: "Could not start payment. Please try again." }, { status: 502 });
  }
}
