import "server-only";
import type { UserRecord } from "@/lib/auth/types";
import { normalizePhoneNumber } from "@/lib/auth/types";
import { resolvePaymentOwnerId } from "@/lib/payments/supabase";

/**
 * Payment ownership is anchored to the stable SosoNet auth user ID, not to
 * mutable email/phone values. A verified contact is required for checkout,
 * but changing a contact can never transfer an existing payment history.
 */
export async function resolvePaymentUserId(user: UserRecord): Promise<string> {
  const hasVerifiedEmail = Boolean(user.emailVerified && user.email?.trim());
  const hasVerifiedPhone = Boolean(
    user.phoneVerified && user.phone && normalizePhoneNumber(user.phone, "+255"),
  );
  if (!hasVerifiedEmail && !hasVerifiedPhone) {
    throw new Error("PAYMENT_IDENTITY_NOT_VERIFIED");
  }
  if (typeof user.id !== "string" || !user.id.trim() || user.id.length > 160) {
    throw new Error("PAYMENT_AUTH_USER_ID_INVALID");
  }
  return resolvePaymentOwnerId(user.id);
}
