import "server-only";
import { createHmac } from "node:crypto";
import type { UserRecord } from "@/lib/auth/types";
import { normalizePhoneNumber } from "@/lib/auth/types";
import { resolvePaymentOwnerId } from "@/lib/payments/supabase";

/**
 * Existing SosoNet auth remains JSON-backed. Payments use a stable pseudonymous
 * owner ID derived only from a verified email and/or verified phone. This lets
 * a user keep access if a serverless instance loses its local JSON session file,
 * without migrating or changing login/session storage.
 */
export async function resolvePaymentUserId(user: UserRecord): Promise<string> {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret || secret.length < 32) throw new Error("PAYMENT_IDENTITY_SECRET_NOT_CONFIGURED");
  const identities: string[] = [];
  if (user.emailVerified && user.email) {
    identities.push(`email:${user.email.trim().toLowerCase()}`);
  }
  if (user.phoneVerified && user.phone) {
    const phone = normalizePhoneNumber(user.phone, "+255");
    if (phone) identities.push(`phone:${phone}`);
  }
  if (identities.length === 0) throw new Error("PAYMENT_IDENTITY_NOT_VERIFIED");
  const hashes = identities.map(identity =>
    createHmac("sha256", secret).update(identity, "utf8").digest("hex"),
  );
  return resolvePaymentOwnerId(hashes);
}
