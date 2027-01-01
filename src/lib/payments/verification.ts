import type { PaymentTransaction } from "@/lib/payments/supabase";

export type ProviderVerification =
  | { result: "success" }
  | { result: "pending" }
  | { result: "failed" }
  | { result: "mismatch"; reason: string };

export function verifyProviderTransaction(
  expected: Pick<PaymentTransaction, "reference" | "amount_tzs" | "currency" | "phone_e164">,
  actual: { reference: string; kind: string; status: string; amount: string | number; currency: string; account: string },
): ProviderVerification {
  if (actual.reference !== expected.reference || actual.kind !== "collect") {
    return { result: "mismatch", reason: "reference_or_kind" };
  }
  if (actual.status === "failed" || actual.status === "expired" || actual.status === "cancelled") return { result: "failed" };
  if (actual.status !== "succeeded") return { result: "pending" };
  const account = actual.account.replace(/^\+/, "");
  const expectedAccount = expected.phone_e164.replace(/^\+/, "");
  if (Number(actual.amount) !== Number(expected.amount_tzs)) return { result: "mismatch", reason: "amount" };
  if (actual.currency !== "TZS" || expected.currency !== "TZS") return { result: "mismatch", reason: "currency" };
  if (account !== expectedAccount) return { result: "mismatch", reason: "phone" };
  return { result: "success" };
}
