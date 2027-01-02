import { normalizePhoneNumber } from "@/lib/auth/types";
export function normalizeTanzanianMobile(raw: string): string | null {
  const normalized = normalizePhoneNumber(raw, "+255");
  if (!normalized || !/^\+255[6-9]\d{8}$/.test(normalized)) return null;
  return normalized;
}
